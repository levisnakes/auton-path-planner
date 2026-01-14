// VEX V5 Auton Path Planner
// Main Application JavaScript

class PathPlanner {
        // Hover-follow preview state
        hoverFollow = false;
        hoverPos = null;
    constructor() {
        // Canvas setup
        this.canvas = document.getElementById('fieldCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Field dimensions (144" x 144" VEX field)
        this.fieldSize = 144; // inches
        this.canvasSize = 576; // pixels
        this.scale = this.canvasSize / this.fieldSize; // 4 pixels per inch
        
        // State
        this.mode = 'waypoint'; // waypoint, action, select, delete
        this.pathPoints = [];
        this.selectedPoint = null;
        this.isDragging = false;
        this.showGrid = true;
        this.showCoords = true;
        this.showTurnRadius = false;
        
        // Robot dimensions
        this.robotWidth = 18; // inches
        this.robotLength = 18; // inches
        
        // Start position
        this.startPos = { x: -45, y: -8, heading: -90 };
        
        // Path manager
        this.savedPaths = [];
        this.currentPathName = 'Untitled Path';
        this.loadSavedPathsFromStorage();
        
        // Field image (optional - can load a VEX field image)
        this.fieldImage = null;
        
        // Initialize
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadFieldImage();
        this.render();
    }
    
    bindEvents() {
                        // Hover-follow toggle button
                        document.getElementById('toggleHoverFollow').addEventListener('click', () => {
                            this.hoverFollow = !this.hoverFollow;
                            if (!this.hoverFollow) this.hoverPos = null;
                            this.render();
                        });
                // Preview mode toggle (press 'P' to toggle)
                document.addEventListener('keydown', (e) => {
                    if (e.key.toLowerCase() === 'p') {
                        this.hoverPreview = !this.hoverPreview;
                        if (!this.hoverPreview) {
                            this.hoverPos = null;
                        }
                        this.render();
                    }
                });
        // Canvas events
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e));
        
        // Mode buttons
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
        });
        
        // Velocity slider
        const velocitySlider = document.getElementById('velocity');
        velocitySlider.addEventListener('input', () => {
            document.getElementById('velocityValue').textContent = velocitySlider.value;
        });
        
        // Action type change
        document.getElementById('actionType').addEventListener('change', (e) => {
            this.updateActionParams(e.target.value);
        });
        
        // Control buttons
        document.getElementById('clearAll').addEventListener('click', () => this.clearAll());
        document.getElementById('undoLast').addEventListener('click', () => this.undoLast());
        document.getElementById('generateCode').addEventListener('click', () => this.generateCode());
        document.getElementById('setStartPos').addEventListener('click', () => this.setStartPosition());
        document.getElementById('setRobotSize').addEventListener('click', () => this.setRobotSize());
        document.getElementById('copyCode').addEventListener('click', () => this.copyCode());
        
        // Save/Load buttons
        document.getElementById('savePath').addEventListener('click', () => this.savePathToFile());
        document.getElementById('loadPath').addEventListener('click', () => document.getElementById('fileInput').click());
        document.getElementById('fileInput').addEventListener('change', (e) => this.loadPathFromFile(e));
        
        // Path manager buttons
        document.getElementById('saveCurrentPath').addEventListener('click', () => this.saveCurrentPath());
        document.getElementById('newPathBtn').addEventListener('click', () => this.createNewPath());
        document.getElementById('currentPathName').addEventListener('input', (e) => {
            this.currentPathName = e.target.value;
        });
        
        // Toggle buttons
        document.getElementById('toggleGrid').addEventListener('click', () => {
            this.showGrid = !this.showGrid;
            this.render();
        });
        document.getElementById('toggleCoords').addEventListener('click', () => {
            this.showCoords = !this.showCoords;
            document.getElementById('coordDisplay').style.display = this.showCoords ? 'block' : 'none';
        });
        document.getElementById('toggleTurnRadius').addEventListener('click', () => {
            this.showTurnRadius = !this.showTurnRadius;
            this.render();
        });
        
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });
        
        // Modal
        document.getElementById('modalCancel').addEventListener('click', () => this.closeModal());
        document.getElementById('modalSave').addEventListener('click', () => this.saveModal());
        
        // Initialize action params
        this.updateActionParams(document.getElementById('actionType').value);
    }
    
    loadFieldImage() {
        // Load the VEX field image
        this.fieldImage = new Image();
        this.fieldImage.onload = () => {
            this.render();
        };
        this.fieldImage.src = 'field.png';
    }
    
    // Convert canvas coordinates to field coordinates (inches)
    canvasToField(canvasX, canvasY) {
        // Canvas origin is top-left, field origin is center
        const fieldX = (canvasX / this.scale) - (this.fieldSize / 2);
        const fieldY = (this.fieldSize / 2) - (canvasY / this.scale);
        return { x: Math.round(fieldX * 10) / 10, y: Math.round(fieldY * 10) / 10 };
    }
    
    // Convert field coordinates to canvas coordinates
    fieldToCanvas(fieldX, fieldY) {
        const canvasX = (fieldX + this.fieldSize / 2) * this.scale;
        const canvasY = (this.fieldSize / 2 - fieldY) * this.scale;
        return { x: canvasX, y: canvasY };
    }
    
    handleCanvasClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const canvasX = e.clientX - rect.left;
        const canvasY = e.clientY - rect.top;
        const fieldPos = this.canvasToField(canvasX, canvasY);
        
        if (this.mode === 'waypoint') {
            this.addWaypoint(fieldPos);
        } else if (this.mode === 'action') {
            this.addAction(fieldPos);
        } else if (this.mode === 'select') {
            this.selectPoint(canvasX, canvasY);
        } else if (this.mode === 'delete') {
            this.deletePoint(canvasX, canvasY);
        }
    }
    
    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const canvasX = e.clientX - rect.left;
        const canvasY = e.clientY - rect.top;
        const fieldPos = this.canvasToField(canvasX, canvasY);
        // Update coordinate display
        document.getElementById('coordDisplay').textContent = 
            `X: ${fieldPos.x}", Y: ${fieldPos.y}"`;
        // Hover-follow preview
        if (this.hoverFollow) {
            this.hoverPos = { x: fieldPos.x, y: fieldPos.y };
            this.render();
        }
        // Handle dragging
        if (this.isDragging && this.selectedPoint !== null) {
            this.pathPoints[this.selectedPoint].x = fieldPos.x;
            this.pathPoints[this.selectedPoint].y = fieldPos.y;
            this.render();
            this.updatePathList();
        }
    }
    
    handleMouseDown(e) {
        if (this.mode === 'select' && this.selectedPoint !== null) {
            const rect = this.canvas.getBoundingClientRect();
            const canvasX = e.clientX - rect.left;
            const canvasY = e.clientY - rect.top;
            
            const point = this.pathPoints[this.selectedPoint];
            const canvasPos = this.fieldToCanvas(point.x, point.y);
            const dist = Math.sqrt(Math.pow(canvasX - canvasPos.x, 2) + Math.pow(canvasY - canvasPos.y, 2));
            
            if (dist < 20) {
                this.isDragging = true;
            }
        }
    }
    
    handleMouseUp(e) {
        this.isDragging = false;
    }
    
    handleDoubleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const canvasX = e.clientX - rect.left;
        const canvasY = e.clientY - rect.top;
        
        const pointIndex = this.findPointAt(canvasX, canvasY);
        if (pointIndex !== -1) {
            this.openEditModal(pointIndex);
        }
    }
    
    findPointAt(canvasX, canvasY) {
        for (let i = this.pathPoints.length - 1; i >= 0; i--) {
            const point = this.pathPoints[i];
            const canvasPos = this.fieldToCanvas(point.x, point.y);
            const dist = Math.sqrt(Math.pow(canvasX - canvasPos.x, 2) + Math.pow(canvasY - canvasPos.y, 2));
            if (dist < 15) {
                return i;
            }
        }
        return -1;
    }
    
    setMode(mode) {
        this.mode = mode;
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
        
        // Update cursor
        if (mode === 'select') {
            this.canvas.style.cursor = 'move';
        } else if (mode === 'delete') {
            this.canvas.style.cursor = 'not-allowed';
        } else {
            this.canvas.style.cursor = 'crosshair';
        }
    }
    
    addWaypoint(fieldPos) {
        const velocity = parseInt(document.getElementById('velocity').value);
        const movementType = document.getElementById('movementType').value;
        
        const waypoint = {
            type: 'waypoint',
            x: fieldPos.x,
            y: fieldPos.y,
            velocity: velocity,
            movementType: movementType,
            reverse: false,
            heading: 0 // Will be calculated based on path
        };
        this.pathPoints.push(waypoint);
        this.render();
        this.updatePathList();
    }
    
    addAction(fieldPos) {
        const actionType = document.getElementById('actionType').value;
        const action = {
            type: 'action',
            x: fieldPos.x,
            y: fieldPos.y,
            actionType: actionType,
            params: this.getActionParams(actionType)
        };
        
        this.pathPoints.push(action);
        this.render();
        this.updatePathList();
    }
    
    updateActionParams(actionType) {
        const paramsDiv = document.getElementById('actionParams');
        
        switch (actionType) {
            case 'wait':
                paramsDiv.innerHTML = `
                    <div class="setting-row">
                        <label>Duration (ms):</label>
                        <input type="number" id="waitDuration" value="500" min="0" max="10000">
                    </div>
                `;
                break;
            case 'updateStatus':
                paramsDiv.innerHTML = `
                    <div class="setting-row">
                        <label>Text:</label>
                        <input type="text" id="statusText" value="Running..." style="flex:1">
                    </div>
                    <div class="setting-row">
                        <label>Percent:</label>
                        <input type="number" id="statusPercent" value="50" min="0" max="100">
                    </div>
                `;
                break;
            default:
                paramsDiv.innerHTML = '';
        }
    }
    
    getActionParams(actionType) {
        switch (actionType) {
            case 'wait':
                const duration = document.getElementById('waitDuration');
                return { duration: duration ? parseInt(duration.value) : 500 };
            case 'updateStatus':
                const text = document.getElementById('statusText');
                const percent = document.getElementById('statusPercent');
                return { 
                    text: text ? text.value : 'Running...', 
                    percent: percent ? parseInt(percent.value) : 50 
                };
            default:
                return {};
        }
    }
    
    selectPoint(canvasX, canvasY) {
        const pointIndex = this.findPointAt(canvasX, canvasY);
        this.selectedPoint = pointIndex !== -1 ? pointIndex : null;
        this.render();
        this.updatePathListSelection();
    }
    
    deletePoint(canvasX, canvasY) {
        const pointIndex = this.findPointAt(canvasX, canvasY);
        if (pointIndex !== -1) {
            this.pathPoints.splice(pointIndex, 1);
            this.selectedPoint = null;
            this.render();
            this.updatePathList();
        }
    }
    
    setStartPosition() {
        this.startPos = {
            x: parseFloat(document.getElementById('startX').value) || 0,
            y: parseFloat(document.getElementById('startY').value) || 0,
            heading: parseFloat(document.getElementById('startHeading').value) || 0
        };
        this.render();
    }
    
    setRobotSize() {
        this.robotWidth = parseFloat(document.getElementById('robotWidth').value) || 18;
        this.robotLength = parseFloat(document.getElementById('robotLength').value) || 18;
        this.render();
    }
    
    clearAll() {
        if (confirm('Are you sure you want to clear all points?')) {
            this.pathPoints = [];
            this.selectedPoint = null;
            this.render();
            this.updatePathList();
        }
    }
    
    undoLast() {
        if (this.pathPoints.length > 0) {
            this.pathPoints.pop();
            this.selectedPoint = null;
            this.render();
            this.updatePathList();
        }
    }
    
    // Rendering
    render() {
        this.ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);
        this.drawField();
        if (this.showGrid) this.drawGrid();
        this.drawStartPosition();
        this.drawPath();
        this.drawPoints();
        // Draw hover-follow robot on path
        if (this.hoverFollow && this.hoverPos && this.pathPoints.length > 0) {
            const closest = this.getClosestPathPoint(this.hoverPos.x, this.hoverPos.y);
            if (closest) {
                this.drawRobotAt(closest.x, closest.y, closest.heading, 0.6);
            }
        }
    }

    // Returns the closest point along the path (with heading) to (x, y)
    getClosestPathPoint(x, y) {
            // Build a list of all path segments (start to first, then between waypoints)
            let points = [{ x: this.startPos.x, y: this.startPos.y, heading: this.startPos.heading }];
            for (const pt of this.pathPoints) {
                if (pt.type === 'waypoint') {
                    points.push({ x: pt.x, y: pt.y, heading: null });
                }
            }
            if (points.length < 2) return null;
            // Find closest segment and t
            let minDist = Infinity, best = null;
            for (let i = 0; i < points.length - 1; i++) {
                const a = points[i], b = points[i + 1];
                // Project (x, y) onto segment ab
                const abx = b.x - a.x, aby = b.y - a.y;
                const apx = x - a.x, apy = y - a.y;
                const abLen2 = abx * abx + aby * aby;
                let t = abLen2 === 0 ? 0 : (abx * apx + aby * apy) / abLen2;
                t = Math.max(0, Math.min(1, t));
                const px = a.x + abx * t, py = a.y + aby * t;
                const dist = Math.hypot(x - px, y - py);
                if (dist < minDist) {
                    minDist = dist;
                    // Heading is direction of segment
                    let heading = Math.atan2(aby, abx) * 180 / Math.PI;
                    if (heading < 0) heading += 360;
                    // Subtract 90 degrees to align with robot's forward direction
                    heading = (heading - 90 + 360) % 360;
                    best = { x: px, y: py, heading };
                }
            }
            return best;
        }
    drawRobotAt(x, y, heading, alpha = 1.0) {
        const canvasPos = this.fieldToCanvas(x, y);
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.translate(canvasPos.x, canvasPos.y);
        this.ctx.rotate(-heading * Math.PI / 180);
        const robotWidth = this.robotWidth * this.scale;
        const robotLength = this.robotLength * this.scale;
        this.ctx.fillStyle = 'rgba(59,130,246,0.3)';
        this.ctx.strokeStyle = '#3b82f6';
        this.ctx.lineWidth = 2;
        this.ctx.fillRect(-robotWidth/2, -robotLength/2, robotWidth, robotLength);
        this.ctx.strokeRect(-robotWidth/2, -robotLength/2, robotWidth, robotLength);
        // Direction indicator
        this.ctx.beginPath();
        this.ctx.moveTo(0, -robotLength/2);
        this.ctx.lineTo(robotWidth/3, -robotLength/4);
        this.ctx.lineTo(-robotWidth/3, -robotLength/4);
        this.ctx.closePath();
        this.ctx.fillStyle = '#3b82f6';
        this.ctx.fill();
        this.ctx.restore();
    }
    
    drawField() {
        // Draw field image if loaded, otherwise draw simple background
        if (this.fieldImage && this.fieldImage.complete) {
            this.ctx.drawImage(this.fieldImage, 0, 0, this.canvasSize, this.canvasSize);
        } else {
            // Field background fallback
            this.ctx.fillStyle = '#404040';
            this.ctx.fillRect(0, 0, this.canvasSize, this.canvasSize);
            
            // Field border
            this.ctx.strokeStyle = '#666';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(0, 0, this.canvasSize, this.canvasSize);
            
            // Draw field tiles (VEX field is 6x6 tiles, each 24"x24")
            const tileSize = 24 * this.scale;
            this.ctx.strokeStyle = '#555';
            this.ctx.lineWidth = 1;
            
            for (let i = 1; i < 6; i++) {
                // Vertical lines
                this.ctx.beginPath();
                this.ctx.moveTo(i * tileSize, 0);
                this.ctx.lineTo(i * tileSize, this.canvasSize);
                this.ctx.stroke();
                
                // Horizontal lines
                this.ctx.beginPath();
                this.ctx.moveTo(0, i * tileSize);
                this.ctx.lineTo(this.canvasSize, i * tileSize);
                this.ctx.stroke();
            }
        }
        
        // Draw center lines (field origin)
        this.ctx.strokeStyle = '#888';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([10, 5]);
        
        // Vertical center
        this.ctx.beginPath();
        this.ctx.moveTo(this.canvasSize / 2, 0);
        this.ctx.lineTo(this.canvasSize / 2, this.canvasSize);
        this.ctx.stroke();
        
        // Horizontal center
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.canvasSize / 2);
        this.ctx.lineTo(this.canvasSize, this.canvasSize / 2);
        this.ctx.stroke();
        
        this.ctx.setLineDash([]);
        
        // Draw axis labels
        this.ctx.fillStyle = '#aaa';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        
        // X-axis labels
        for (let x = -72; x <= 72; x += 24) {
            const canvasPos = this.fieldToCanvas(x, 0);
            this.ctx.fillText(`${x}"`, canvasPos.x, this.canvasSize - 5);
        }
        
        // Y-axis labels
        this.ctx.textAlign = 'left';
        for (let y = -72; y <= 72; y += 24) {
            if (y !== 0) {
                const canvasPos = this.fieldToCanvas(0, y);
                this.ctx.fillText(`${y}"`, 5, canvasPos.y + 4);
            }
        }
    }
    
    drawGrid() {
        this.ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        this.ctx.lineWidth = 1;
        
        const gridSpacing = 6 * this.scale; // 6 inch grid
        
        for (let i = 0; i <= this.fieldSize; i += 6) {
            const pos = i * this.scale;
            
            this.ctx.beginPath();
            this.ctx.moveTo(pos, 0);
            this.ctx.lineTo(pos, this.canvasSize);
            this.ctx.stroke();
            
            this.ctx.beginPath();
            this.ctx.moveTo(0, pos);
            this.ctx.lineTo(this.canvasSize, pos);
            this.ctx.stroke();
        }
    }
    
    drawStartPosition() {
        const canvasPos = this.fieldToCanvas(this.startPos.x, this.startPos.y);
        
        // Draw robot representation
        this.ctx.save();
        this.ctx.translate(canvasPos.x, canvasPos.y);
        this.ctx.rotate(-this.startPos.heading * Math.PI / 180);
        
        // Robot body (width x length rectangle)
        const robotWidth = this.robotWidth * this.scale;
        const robotLength = this.robotLength * this.scale;
        this.ctx.fillStyle = 'rgba(74, 222, 128, 0.3)';
        this.ctx.strokeStyle = '#4ade80';
        this.ctx.lineWidth = 2;
        this.ctx.fillRect(-robotWidth/2, -robotLength/2, robotWidth, robotLength);
        this.ctx.strokeRect(-robotWidth/2, -robotLength/2, robotWidth, robotLength);
        
        // Direction indicator (front of robot)
        this.ctx.beginPath();
        this.ctx.moveTo(0, -robotLength/2);
        this.ctx.lineTo(robotWidth/3, -robotLength/4);
        this.ctx.lineTo(-robotWidth/3, -robotLength/4);
        this.ctx.closePath();
        this.ctx.fillStyle = '#4ade80';
        this.ctx.fill();
        
        this.ctx.restore();
        
        // Label
        this.ctx.fillStyle = '#4ade80';
        this.ctx.font = 'bold 10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('START', canvasPos.x, canvasPos.y + Math.max(robotWidth, robotLength)/2 + 15);
    }
    
    drawPath() {
        if (this.pathPoints.length === 0) return;
        
        // Draw turn radius indicators and path preview
        if (this.showTurnRadius) {
            this.drawTurnRadiusVisualization();
        }
        
        // Draw lines connecting waypoints
        this.ctx.strokeStyle = 'rgba(233, 69, 96, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        
        let lastWaypoint = this.fieldToCanvas(this.startPos.x, this.startPos.y);
        
        this.ctx.beginPath();
        this.ctx.moveTo(lastWaypoint.x, lastWaypoint.y);
        
        for (const point of this.pathPoints) {
            if (point.type === 'waypoint') {
                const canvasPos = this.fieldToCanvas(point.x, point.y);
                this.ctx.lineTo(canvasPos.x, canvasPos.y);
                lastWaypoint = canvasPos;
            }
        }
        
        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }
    
    drawTurnRadiusVisualization() {
        // Draw turn arcs showing how robot will turn to face each waypoint
        let lastPos = { x: this.startPos.x, y: this.startPos.y, heading: this.startPos.heading };
        
        this.ctx.save();
        
        for (const point of this.pathPoints) {
            if (point.type === 'waypoint' && point.movementType === 'driveTo') {
                // Calculate heading to target
                const targetHeading = this.calculateHeading(lastPos, point);
                let deltaHeading = targetHeading - lastPos.heading;
                
                // Normalize to -180 to 180
                while (deltaHeading > 180) deltaHeading -= 360;
                while (deltaHeading < -180) deltaHeading += 360;
                
                // Only draw if there's a significant turn
                if (Math.abs(deltaHeading) > 5) {
                    const canvasPos = this.fieldToCanvas(lastPos.x, lastPos.y);
                    const turnRadius = Math.max(this.robotWidth, this.robotLength) * this.scale * 1.2;
                    
                    // Draw turn arc
                    this.ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
                    this.ctx.lineWidth = 2;
                    this.ctx.setLineDash([3, 3]);
                    
                    const startAngle = -(lastPos.heading - 90) * Math.PI / 180;
                    const endAngle = -(targetHeading - 90) * Math.PI / 180;
                    
                    this.ctx.beginPath();
                    this.ctx.arc(canvasPos.x, canvasPos.y, turnRadius, startAngle, endAngle, deltaHeading < 0);
                    this.ctx.stroke();
                    
                    // Draw arrow showing turn direction
                    const midAngle = startAngle + (endAngle - startAngle) / 2;
                    const arrowX = canvasPos.x + Math.cos(midAngle) * turnRadius;
                    const arrowY = canvasPos.y + Math.sin(midAngle) * turnRadius;
                    
                    this.ctx.fillStyle = 'rgba(59, 130, 246, 0.6)';
                    this.ctx.font = 'bold 14px Arial';
                    this.ctx.textAlign = 'center';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText(deltaHeading > 0 ? '↻' : '↺', arrowX, arrowY);
                }
                
                lastPos = { x: point.x, y: point.y, heading: targetHeading };
            }
        }
        
        this.ctx.restore();
        this.ctx.setLineDash([]);
    }
    
    drawPoints() {
        this.pathPoints.forEach((point, index) => {
            const canvasPos = this.fieldToCanvas(point.x, point.y);
            const isSelected = index === this.selectedPoint;
            
            if (point.type === 'waypoint') {
                this.drawWaypointMarker(canvasPos, index + 1, isSelected);
            } else if (point.type === 'action') {
                this.drawActionMarker(canvasPos, point.actionType, isSelected);
            }
        });
    }
    
    drawWaypointMarker(pos, number, isSelected) {
        const radius = isSelected ? 14 : 12;
        
        // Outer circle
        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        this.ctx.fillStyle = isSelected ? '#ff6b6b' : '#e94560';
        this.ctx.fill();
        
        // Border
        this.ctx.strokeStyle = isSelected ? '#fff' : '#ff8a8a';
        this.ctx.lineWidth = isSelected ? 3 : 2;
        this.ctx.stroke();
        
        // Number
        this.ctx.fillStyle = '#fff';
        this.ctx.font = 'bold 10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(number.toString(), pos.x, pos.y);
    }
    
    drawActionMarker(pos, actionType, isSelected) {
        const size = isSelected ? 12 : 10;
        
        // Diamond shape
        this.ctx.beginPath();
        this.ctx.moveTo(pos.x, pos.y - size);
        this.ctx.lineTo(pos.x + size, pos.y);
        this.ctx.lineTo(pos.x, pos.y + size);
        this.ctx.lineTo(pos.x - size, pos.y);
        this.ctx.closePath();
        
        this.ctx.fillStyle = isSelected ? '#fcd34d' : '#fbbf24';
        this.ctx.fill();
        
        this.ctx.strokeStyle = isSelected ? '#fff' : '#fef3c7';
        this.ctx.lineWidth = isSelected ? 3 : 2;
        this.ctx.stroke();
        
        // Icon
        this.ctx.fillStyle = '#000';
        this.ctx.font = 'bold 8px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('⚡', pos.x, pos.y);
    }
    
    // Path List UI
    updatePathList() {
        const listContainer = document.getElementById('pathList');
        
        if (this.pathPoints.length === 0) {
            listContainer.innerHTML = '<div class="empty-state">Click on the field to add waypoints</div>';
            return;
        }
        
        listContainer.innerHTML = this.pathPoints.map((point, index) => {
            const isSelected = index === this.selectedPoint;
            
            if (point.type === 'waypoint') {
                return `
                    <div class="path-item ${isSelected ? 'selected' : ''}" data-index="${index}" draggable="true">
                        <div class="path-item-icon waypoint">${index + 1}</div>
                        <div class="path-item-info">
                            <div class="path-item-title">${this.getMovementLabel(point.movementType)}</div>
                            <div class="path-item-detail">X: ${point.x}", Y: ${point.y}" @ ${point.velocity}%</div>
                        </div>
                        <div class="path-item-actions">
                            <button class="btn-small" onclick="planner.openEditModal(${index})">✏️</button>
                            <button class="btn-small" onclick="planner.deletePointByIndex(${index})">🗑️</button>
                        </div>
                    </div>
                `;
            } else {
                return `
                    <div class="path-item ${isSelected ? 'selected' : ''}" data-index="${index}" draggable="true">
                        <div class="path-item-icon action">⚡</div>
                        <div class="path-item-info">
                            <div class="path-item-title">${this.getActionLabel(point.actionType)}</div>
                            <div class="path-item-detail">${this.getActionDetail(point)}</div>
                        </div>
                        <div class="path-item-actions">
                            <button class="btn-small" onclick="planner.openEditModal(${index})">✏️</button>
                            <button class="btn-small" onclick="planner.deletePointByIndex(${index})">🗑️</button>
                        </div>
                    </div>
                `;
            }
        }).join('');
        
        // Add drag and drop
        this.initDragAndDrop();
    }
    
    initDragAndDrop() {
        const items = document.querySelectorAll('.path-item');
        items.forEach(item => {
            item.addEventListener('dragstart', (e) => {
                item.classList.add('dragging');
                e.dataTransfer.setData('text/plain', item.dataset.index);
            });
            
            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
            });
            
            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                item.classList.add('drag-over');
            });
            
            item.addEventListener('dragleave', () => {
                item.classList.remove('drag-over');
            });
            
            item.addEventListener('drop', (e) => {
                e.preventDefault();
                item.classList.remove('drag-over');
                
                const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
                const toIndex = parseInt(item.dataset.index);
                
                if (fromIndex !== toIndex) {
                    const movedItem = this.pathPoints.splice(fromIndex, 1)[0];
                    this.pathPoints.splice(toIndex, 0, movedItem);
                    this.render();
                    this.updatePathList();
                }
            });
            
            item.addEventListener('click', () => {
                this.selectedPoint = parseInt(item.dataset.index);
                this.render();
                this.updatePathListSelection();
            });
        });
    }
    
    updatePathListSelection() {
        document.querySelectorAll('.path-item').forEach((item, index) => {
            item.classList.toggle('selected', index === this.selectedPoint);
        });
    }
    
    getMovementLabel(type) {
        const labels = {
            'driveDistance': 'Drive Distance',
            'driveTo': 'Drive To',
            'turnTo': 'Turn To',
            'move': 'Move (Relative)',
            'turning': 'Turn (Relative)'
        };
        return labels[type] || type;
    }
    
    getActionLabel(type) {
        const labels = {
            'intakeMode1': 'Mode 1 - Down Arrow',
            'intakeMode2': 'Mode 2 - Right Arrow',
            'intakeMode3': 'Mode 3 - Y Button',
            'intakeMode4': 'Mode 4 - B Button',
            'stopIntake': 'Stop - No buttons',
            'pneumatics1On': 'Pneumatics 1 ON',
            'pneumatics1Off': 'Pneumatics 1 OFF',
            'pneumatics2On': 'Pneumatics 2 ON',
            'pneumatics2Off': 'Pneumatics 2 OFF',
            'wait': 'Wait',
            'updateStatus': 'Update Status'
        };
        return labels[type] || type;
    }
    
    getActionDetail(point) {
        if (point.actionType === 'wait') {
            return `${point.params.duration}ms`;
        } else if (point.actionType === 'updateStatus') {
            return `"${point.params.text}" - ${point.params.percent}%`;
        }
        return `at (${point.x}", ${point.y}")`;
    }
    
    deletePointByIndex(index) {
        this.pathPoints.splice(index, 1);
        if (this.selectedPoint === index) {
            this.selectedPoint = null;
        } else if (this.selectedPoint > index) {
            this.selectedPoint--;
        }
        this.render();
        this.updatePathList();
    }
    
    // Modal
    openEditModal(index) {
        const point = this.pathPoints[index];
        const modal = document.getElementById('editModal');
        const modalBody = document.getElementById('modalBody');
        
        modal.dataset.editIndex = index;
        
        if (point.type === 'waypoint') {
            document.getElementById('modalTitle').textContent = 'Edit Waypoint';
            modalBody.innerHTML = `
                <div class="setting-row">
                    <label>X (inches):</label>
                    <input type="number" id="editX" value="${point.x}" step="0.1">
                </div>
                <div class="setting-row">
                    <label>Y (inches):</label>
                    <input type="number" id="editY" value="${point.y}" step="0.1">
                </div>
                <div class="setting-row">
                    <label>Velocity (%):</label>
                    <input type="number" id="editVelocity" value="${point.velocity}" min="10" max="100">
                </div>
                <div class="setting-row">
                    <label>Movement:</label>
                    <select id="editMovementType">
                        <option value="driveDistance" ${point.movementType === 'driveDistance' ? 'selected' : ''}>Drive Distance (Simple)</option>
                        <option value="driveTo" ${point.movementType === 'driveTo' ? 'selected' : ''}>Drive To (Absolute)</option>
                        <option value="turnTo" ${point.movementType === 'turnTo' ? 'selected' : ''}>Turn To (Absolute)</option>
                        <option value="move" ${point.movementType === 'move' ? 'selected' : ''}>Move (Relative)</option>
                        <option value="turning" ${point.movementType === 'turning' ? 'selected' : ''}>Turn (Relative)</option>
                    </select>
                </div>
                <div class="setting-row">
                    <label>Reverse:</label>
                    <input type="checkbox" id="editReverse" ${point.reverse ? 'checked' : ''}>
                </div>
            `;
        } else {
            document.getElementById('modalTitle').textContent = 'Edit Action';
            let paramsHtml = '';
            
            if (point.actionType === 'wait') {
                paramsHtml = `
                    <div class="setting-row">
                        <label>Duration (ms):</label>
                        <input type="number" id="editWaitDuration" value="${point.params.duration}">
                    </div>
                `;
            } else if (point.actionType === 'updateStatus') {
                paramsHtml = `
                    <div class="setting-row">
                        <label>Text:</label>
                        <input type="text" id="editStatusText" value="${point.params.text}">
                    </div>
                    <div class="setting-row">
                        <label>Percent:</label>
                        <input type="number" id="editStatusPercent" value="${point.params.percent}" min="0" max="100">
                    </div>
                `;
            }
            
            modalBody.innerHTML = `
                <div class="setting-row">
                    <label>Action Type:</label>
                    <select id="editActionType">
                        <option value="intakeMode1" ${point.actionType === 'intakeMode1' ? 'selected' : ''}>Mode 1 - Down Arrow</option>
                        <option value="intakeMode2" ${point.actionType === 'intakeMode2' ? 'selected' : ''}>Mode 2 - Right Arrow</option>
                        <option value="intakeMode3" ${point.actionType === 'intakeMode3' ? 'selected' : ''}>Mode 3 - Y Button (Toggle)</option>
                        <option value="intakeMode4" ${point.actionType === 'intakeMode4' ? 'selected' : ''}>Mode 4 - B Button</option>
                        <option value="stopIntake" ${point.actionType === 'stopIntake' ? 'selected' : ''}>Stop - No buttons pressed</option>
                        <option value="pneumatics1On" ${point.actionType === 'pneumatics1On' ? 'selected' : ''}>Pneumatics.set(true)</option>
                        <option value="pneumatics1Off" ${point.actionType === 'pneumatics1Off' ? 'selected' : ''}>Pneumatics.set(false)</option>
                        <option value="pneumatics2On" ${point.actionType === 'pneumatics2On' ? 'selected' : ''}>Pneumatics2.set(true)</option>
                        <option value="pneumatics2Off" ${point.actionType === 'pneumatics2Off' ? 'selected' : ''}>Pneumatics2.set(false)</option>
                        <option value="wait" ${point.actionType === 'wait' ? 'selected' : ''}>wait(ms)</option>
                        <option value="updateStatus" ${point.actionType === 'updateStatus' ? 'selected' : ''}>updateAutonStatus()</option>
                    </select>
                </div>
                ${paramsHtml}
            `;
        }
        
        modal.classList.add('active');
    }
    
    closeModal() {
        document.getElementById('editModal').classList.remove('active');
    }
    
    saveModal() {
        const modal = document.getElementById('editModal');
        const index = parseInt(modal.dataset.editIndex);
        const point = this.pathPoints[index];
        
        if (point.type === 'waypoint') {
            point.x = parseFloat(document.getElementById('editX').value);
            point.y = parseFloat(document.getElementById('editY').value);
            point.velocity = parseInt(document.getElementById('editVelocity').value);
            point.movementType = document.getElementById('editMovementType').value;
            point.reverse = document.getElementById('editReverse')?.checked || false;
        } else {
            point.actionType = document.getElementById('editActionType').value;
            
            if (point.actionType === 'wait') {
                const durationEl = document.getElementById('editWaitDuration');
                point.params = { duration: durationEl ? parseInt(durationEl.value) : 500 };
            } else if (point.actionType === 'updateStatus') {
                const textEl = document.getElementById('editStatusText');
                const percentEl = document.getElementById('editStatusPercent');
                point.params = { 
                    text: textEl ? textEl.value : 'Running...', 
                    percent: percentEl ? parseInt(percentEl.value) : 50 
                };
            } else {
                point.params = {};
            }
        }
        
        this.closeModal();
        this.render();
        this.updatePathList();
    }
    
    // Tab switching
    switchTab(tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.toggle('active', tab.id === tabName + 'Tab');
        });
        
        // Update saved paths list when switching to path manager
        if (tabName === 'pathManager') {
            this.updateSavedPathsList();
        }
    }
    
    // Code Generation
    generateCode() {
        let code = [];
        
        // Header
        code.push('// VEX V5 Autonomous Routine');
        code.push('// Generated by Auton Path Planner');
        code.push(`// Generated: ${new Date().toLocaleString()}`);
        code.push('');
        code.push('void autonomous() {');
        code.push('    // Initialize odometry');
        code.push('    initializeOdometry();');
        code.push(`    resetOdometry(${this.startPos.x}, ${this.startPos.y}, ${this.startPos.heading});`);
        code.push('');
        
        let lastPos = { x: this.startPos.x, y: this.startPos.y };
        let currentHeading = this.startPos.heading;
        let stepNum = 1;
        
        for (const point of this.pathPoints) {
            if (point.type === 'waypoint') {
                code.push(`    // Step ${stepNum}: ${this.getMovementLabel(point.movementType)}`);
                
                switch (point.movementType) {
                    case 'driveDistance': {
                        // Calculate heading to target
                        const targetHeading = this.calculateHeading(lastPos, point);
                        let turnAngle;
                        let driveDistance = this.calculateDistance(lastPos, point);
                        if (point.reverse) {
                            // For reverse, turn to face away from the target
                            turnAngle = ((targetHeading + 180) % 360) - currentHeading;
                            // Normalize to -180 to 180
                            while (turnAngle > 180) turnAngle -= 360;
                            while (turnAngle < -180) turnAngle += 360;
                            // Only add turnDegrees if not the very first waypoint, or if the angle is significant
                            if (stepNum > 1 && Math.abs(turnAngle) > 2) {
                                code.push(`    turnDegrees(${turnAngle.toFixed(1)}, 30);`);
                                currentHeading = (targetHeading + 180) % 360;
                            } else if (stepNum === 1) {
                                if (Math.abs(turnAngle) > 10) {
                                    code.push(`    turnDegrees(${turnAngle.toFixed(1)}, 30);`);
                                    currentHeading = (targetHeading + 180) % 360;
                                } else {
                                    currentHeading = (targetHeading + 180) % 360;
                                }
                            }
                            driveDistance = -driveDistance;
                        } else {
                            turnAngle = targetHeading - currentHeading;
                            while (turnAngle > 180) turnAngle -= 360;
                            while (turnAngle < -180) turnAngle += 360;
                            if (stepNum > 1 && Math.abs(turnAngle) > 2) {
                                code.push(`    turnDegrees(${turnAngle.toFixed(1)}, 30);`);
                                currentHeading = targetHeading;
                            } else if (stepNum === 1) {
                                if (Math.abs(turnAngle) > 10) {
                                    code.push(`    turnDegrees(${turnAngle.toFixed(1)}, 30);`);
                                    currentHeading = targetHeading;
                                } else {
                                    currentHeading = targetHeading;
                                }
                            }
                        }
                        code.push(`    driveDistance(${driveDistance.toFixed(1)}, ${point.velocity});`);
                        break;
                    }
                    case 'driveTo':
                        code.push(`    driveTo(${point.x}, ${point.y}, ${point.velocity});`);
                        break;
                    case 'turnTo':
                        // Calculate heading to target
                        const heading = this.calculateHeading(lastPos, point);
                        code.push(`    turnTo(${heading.toFixed(1)}, ${point.velocity});`);
                        currentHeading = heading;
                        break;
                    case 'move':
                        // Calculate relative distance
                        const distance = this.calculateDistance(lastPos, point);
                        code.push(`    move(${distance.toFixed(1)}, ${point.velocity});`);
                        break;
                    case 'turning':
                        // Calculate relative angle
                        const angle = this.calculateHeading(lastPos, point);
                        code.push(`    turning(${angle.toFixed(1)}, ${point.velocity});`);
                        currentHeading = (currentHeading + angle) % 360;
                        break;
                }
                
                lastPos = { x: point.x, y: point.y };
                stepNum++;
            } else if (point.type === 'action') {
                code.push(`    // Step ${stepNum}: ${this.getActionLabel(point.actionType)}`);
                
                switch (point.actionType) {
                    case 'intakeMode1':
                        code.push('    intakeMode1();');
                        break;
                    case 'intakeMode2':
                        code.push('    intakeMode2();');
                        break;
                    case 'intakeMode3':
                        code.push('    intakeMode3();');
                        break;
                    case 'intakeMode4':
                        code.push('    intakeMode4();');
                        break;
                    case 'stopIntake':
                        code.push('    stopIntake();');
                        break;
                    case 'pneumatics1On':
                        code.push('    Pneumatics.set(true);');
                        break;
                    case 'pneumatics1Off':
                        code.push('    Pneumatics.set(false);');
                        break;
                    case 'pneumatics2On':
                        code.push('    Pneumatics2.set(true);');
                        break;
                    case 'pneumatics2Off':
                        code.push('    Pneumatics2.set(false);');
                        break;
                    case 'wait':
                        code.push(`    wait(${point.params.duration}, msec);`);
                        break;
                    case 'updateStatus':
                        code.push(`    updateAutonStatus("${point.params.text}", ${point.params.percent});`);
                        break;
                }
                
                stepNum++;
            }
            
            code.push('');
        }
        
        code.push('    // Autonomous complete');
        code.push('    updateAutonStatus("Complete", 100);');
        code.push('}');
        
        const codeOutput = document.getElementById('codeOutput');
        codeOutput.textContent = code.join('\n');
        
        // Switch to code tab
        this.switchTab('codeOutput');
    }
    
    calculateDistance(from, to) {
        return Math.sqrt(Math.pow(to.x - from.x, 2) + Math.pow(to.y - from.y, 2));
    }
    
    calculateHeading(from, to) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        let heading = Math.atan2(dy, dx) * 180 / Math.PI;
        if (heading < 0) heading += 360;
        // Subtract 90 degrees to align with robot's forward direction
        heading = (heading - 90 + 360) % 360;
        return heading;
    }
    
    copyCode() {
        const code = document.getElementById('codeOutput').textContent;
        navigator.clipboard.writeText(code).then(() => {
            const btn = document.getElementById('copyCode');
            const originalText = btn.innerHTML;
            btn.innerHTML = '✅ Copied!';
            setTimeout(() => {
                btn.innerHTML = originalText;
            }, 2000);
        });
    }
    
    // ========== SAVE/LOAD FUNCTIONALITY ==========
    
    savePathToFile() {
        const pathData = {
            name: this.currentPathName,
            startPos: this.startPos,
            robotWidth: this.robotWidth,
            robotLength: this.robotLength,
            pathPoints: this.pathPoints,
            version: '1.0'
        };
        
        const dataStr = JSON.stringify(pathData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `${this.currentPathName.replace(/[^a-z0-9]/gi, '_')}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }
    
    loadPathFromFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const pathData = JSON.parse(e.target.result);
                this.currentPathName = pathData.name || 'Loaded Path';
                this.startPos = pathData.startPos || { x: 0, y: 0, heading: 0 };
                this.robotWidth = pathData.robotWidth || 18;
                this.robotLength = pathData.robotLength || 18;
                this.pathPoints = pathData.pathPoints || [];
                
                // Update UI
                document.getElementById('currentPathName').value = this.currentPathName;
                document.getElementById('startX').value = this.startPos.x;
                document.getElementById('startY').value = this.startPos.y;
                document.getElementById('startHeading').value = this.startPos.heading;
                document.getElementById('robotWidth').value = this.robotWidth;
                document.getElementById('robotLength').value = this.robotLength;
                
                this.selectedPoint = null;
                this.render();
                this.updatePathList();
            } catch (error) {
                alert('Error loading path file: ' + error.message);
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    }
    
    // ========== PATH MANAGER ==========
    
    loadSavedPathsFromStorage() {
        const stored = localStorage.getItem('vexAutonPaths');
        if (stored) {
            try {
                this.savedPaths = JSON.parse(stored);
            } catch (e) {
                this.savedPaths = [];
            }
        }
    }
    
    saveSavedPathsToStorage() {
        localStorage.setItem('vexAutonPaths', JSON.stringify(this.savedPaths));
    }
    
    saveCurrentPath() {
        const pathData = {
            name: this.currentPathName,
            startPos: this.startPos,
            robotWidth: this.robotWidth,
            robotLength: this.robotLength,
            pathPoints: JSON.parse(JSON.stringify(this.pathPoints)),
            timestamp: Date.now()
        };
        
        // Check if path with same name exists
        const existingIndex = this.savedPaths.findIndex(p => p.name === this.currentPathName);
        if (existingIndex !== -1) {
            if (confirm(`Path "${this.currentPathName}" already exists. Overwrite?`)) {
                this.savedPaths[existingIndex] = pathData;
            } else {
                return;
            }
        } else {
            this.savedPaths.push(pathData);
        }
        
        this.saveSavedPathsToStorage();
        this.updateSavedPathsList();
    }
    
    loadSavedPath(index) {
        const pathData = this.savedPaths[index];
        if (!pathData) return;
        
        this.currentPathName = pathData.name;
        this.startPos = pathData.startPos;
        this.robotWidth = pathData.robotWidth || 18;
        this.robotLength = pathData.robotLength || 18;
        this.pathPoints = JSON.parse(JSON.stringify(pathData.pathPoints));
        
        // Update UI
        document.getElementById('currentPathName').value = this.currentPathName;
        document.getElementById('startX').value = this.startPos.x;
        document.getElementById('startY').value = this.startPos.y;
        document.getElementById('startHeading').value = this.startPos.heading;
        document.getElementById('robotWidth').value = this.robotWidth;
        document.getElementById('robotLength').value = this.robotLength;
        
        this.selectedPoint = null;
        this.render();
        this.updatePathList();
        this.switchTab('pathList');
    }
    
    deleteSavedPath(index) {
        if (confirm(`Delete path "${this.savedPaths[index].name}"?`)) {
            this.savedPaths.splice(index, 1);
            this.saveSavedPathsToStorage();
            this.updateSavedPathsList();
        }
    }
    
    createNewPath() {
        if (this.pathPoints.length > 0) {
            if (!confirm('Create new path? Current unsaved changes will be lost.')) {
                return;
            }
        }
        
        this.pathPoints = [];
        this.currentPathName = 'Untitled Path';
        this.startPos = { x: -45, y: -8, heading: -90 };
        
        document.getElementById('currentPathName').value = this.currentPathName;
        document.getElementById('startX').value = -45;
        document.getElementById('startY').value = -8;
        document.getElementById('startHeading').value = -90;
        
        this.selectedPoint = null;
        this.render();
        this.updatePathList();
        this.switchTab('pathList');
    }
    
    updateSavedPathsList() {
        const listContainer = document.getElementById('savedPathsList');
        
        if (this.savedPaths.length === 0) {
            listContainer.innerHTML = '<div class="empty-state">No saved paths yet</div>';
            return;
        }
        
        listContainer.innerHTML = this.savedPaths.map((path, index) => {
            const date = new Date(path.timestamp);
            return `
                <div class="path-item" style="cursor: pointer;">
                    <div class="path-item-icon waypoint">📁</div>
                    <div class="path-item-info" onclick="planner.loadSavedPath(${index})">
                        <div class="path-item-title">${path.name}</div>
                        <div class="path-item-detail">${path.pathPoints.length} points | ${date.toLocaleDateString()}</div>
                    </div>
                    <div class="path-item-actions">
                        <button class="btn-small" onclick="planner.loadSavedPath(${index})">📂</button>
                        <button class="btn-small" onclick="event.stopPropagation(); planner.deleteSavedPath(${index})">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }
    
}


// Initialize the planner
let planner;
document.addEventListener('DOMContentLoaded', () => {
    planner = new PathPlanner();
});
