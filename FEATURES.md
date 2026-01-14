# VEX V5 Auton Path Planner - New Features

## 1. Save/Load Paths 💾
- **Save to File**: Export your path as a JSON file to share or backup
- **Load from File**: Import previously saved paths
- Saves all path points, robot dimensions, and start position

### How to Use:
- Click "💾 Save Path" to download path as JSON
- Click "📂 Load Path" to browse and load a saved path file

---

## 2. Path Animation ▶️
Simulates how your robot will actually move based on VEX odometry!

### Features:
- **Realistic Movement**: Emulates differential drive robot behavior
- **Turn-then-Drive**: For `driveTo()` commands, robot turns to face target first
- **Adjustable Speed**: Control animation playback speed (0.5x to 5x)
- **Motor Physics**: Uses VEX blue motor cartridge specs (600 RPM, ~63 in/s max)

### Movement Simulation:
- `driveTo(x, y)` - Turns to heading, then drives straight
- `turnTo(heading)` - Rotates in place to absolute heading
- `move(distance)` - Drives forward/backward relative to current heading
- `turning(degrees)` - Rotates in place by relative angle

### How to Use:
- Build your path with waypoints
- Click "▶️ Play Animation" to watch the robot move
- Adjust speed slider for faster/slower playback
- Click "⏹️ Stop" to halt animation

---

## 3. Multiple Paths Manager 🗂️
Save and switch between different autonomous routines!

### Features:
- **Local Storage**: Paths saved in browser (persists across sessions)
- **Quick Switching**: Load any saved path with one click
- **Path Library**: Keep multiple strategies organized
- **Timestamps**: See when each path was saved

### How to Use:
1. Create your path
2. Go to "🗂️ Path Manager" tab
3. Enter a name in "Current Path Name" field
4. Click "💾 Save Current" to add to library
5. Click "➕ New" to start a fresh path
6. Click 📂 on any saved path to load it
7. Click 🗑️ to delete a saved path

---

## 4. Turn Radius Visualization 🔄
See how your robot will turn at each waypoint!

### Features:
- **Turn Arcs**: Blue dashed arcs show turning motion
- **Direction Indicators**: ↻ (clockwise) or ↺ (counterclockwise)
- **Smart Display**: Only shows turns > 5 degrees
- **Real-time**: Updates as you add/move waypoints

### What It Shows:
- For `driveTo()` waypoints: displays the turn needed to face the target
- Arc radius based on robot dimensions
- Helps visualize and optimize path efficiency

---

## Technical Details

### Animation Physics:
- Based on VEX Blue Motor Cartridges (600 RPM)
- Assumes 4" wheels → ~63 inches/second max speed
- Turn rate: ~180 degrees/second
- Velocity parameter scales from max speed

### Odometry Simulation:
The animation mimics the odometry tracking system in your robot code:
- Position updated based on encoder deltas
- Heading tracked by inertial sensor
- Differential drive kinematics

### File Format:
Saved paths use JSON format:
```json
{
  "name": "Path Name",
  "startPos": { "x": 0, "y": 0, "heading": 0 },
  "robotWidth": 18,
  "robotLength": 18,
  "pathPoints": [...],
  "version": "1.0"
}
```

---

## Tips & Tricks

1. **Test Before Competition**: Use animation to verify paths work as expected
2. **Save Often**: Use Path Manager to save variations of strategies
3. **Watch Turn Arcs**: Optimize path by minimizing unnecessary turns
4. **Speed Matters**: Higher velocity = faster but less control in animation
5. **Export Important Paths**: Download JSON files as backup

---

Created by **36867B jank magic** 🤖
