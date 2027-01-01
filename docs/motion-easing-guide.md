# Acceleration & Deceleration Mechanism (Easing Guide)

**Easing** (acceleration and deceleration) is the backbone of turning mechanical digital movement into natural motion that mimics real-world physics and a documentary cinematographer's lens. The core rule in this workflow is a **strict ban on linear motion (`Linear`)** for all primary animations, reserving it exclusively for ultra-slow archival background drift.

## 1. Why Linear Motion Is Banned

In linear motion, an object or camera moves at a constant speed from the first frame to the last, then stops abruptly with zero inertia. This behavior does not exist in nature and makes motion graphics feel stiff and artificial. Instead, we shape the **Speed Curve** using **Cubic Bezier** equations so every movement carries physical weight and deliberate visual rhythm.

## 2. The Four Approved Easing Curves

### 1. Smooth Ease-In (Acceleration)
* **Cubic Bezier:** `Easing.bezier(0.55, 0.05, 0.85, 0.15)`
* **Speed Behavior:** Starts gently from rest and accelerates progressively until it hits peak velocity at the final frame.
* **When to Use:**
  * Elements exiting the frame (Exits).
  * Accelerating into a dramatic impact or whip transition (Transition Whip).
  * Pulling the camera rapidly toward the next scene.

### 2. Smooth Ease-Out (Deceleration)
* **Cubic Bezier:** `Easing.bezier(0.16, 1, 0.3, 1)`
* **Speed Behavior:** Launches with a punchy, high-energy burst to grab the viewer's eye immediately, then decelerates smoothly and settles cleanly without a harsh stop.
* **When to Use:**
  * Primary elements entering the frame (Polaroid cards, headlines, archival photos).
  * Drawing data curves or highlighter sweeps (Highlighter Sweep).
  * Post-cut punch settles right after a sudden zoom cut.

### 3. Smooth Ease-In-Out (Acceleration then Deceleration)
* **Cubic Bezier:** `Easing.bezier(0.65, 0, 0.35, 1)`
* **Speed Behavior:** Starts smoothly from rest, accelerates to peak speed in the middle of the path, then decelerates gradually to a soft stop.
* **When to Use:**
  * Gliding the camera from one element to another across an archival desk (`Pan / Travel`).
  * Shifting between points on 3D parallax maps.
  * Deliberate visual reveals and balanced framing shifts.

### 4. Inverted S-Curve (`Ease-Out-In`)
* **Cubic Bezier:** `Easing.bezier(0.15, 0.85, 0.85, 0.15)`
* **Speed Behavior:** Enters fast, slows down in the middle (creating a brief focal pause for reading or inspection), then accelerates back out.
* **When to Use:**
  * Passing elements that sweep in quickly, linger just long enough to be read at center frame, and whip out on the opposite side.

## 3. Follow-Through & Secondary Motion

Motion does not end the exact frame a primary element settles via `Ease-Out`:
* When a Polaroid card or newspaper clipping lands, its attached details (**drop shadow, adhesive tape, pushpin**) continue with a subtle physical micro-oscillation (Spring physics) for a few extra frames before coming to full rest.
* This slight offset adds tangible weight and gravity, breaking digital rigidity.

## 4. How Easing Integrates with the Continuous Camera Track (`cameraTrack.ts`)

To prevent unintended zoom jumps right before a camera pan, easing curves operate inside a continuous keyframe track linking each keyframe (`k0`) to the next (`k1`):
* **Smooth modes (`"easeInOut"`, `"easeOut"`, `"easeIn"`):** Compute normalized progress `t` between the two keyframes and pass it through the selected Bezier curve to interpolate `(cx, cy, zoom)` starting from the **exact coordinates where the previous move ended**.
* **Hold mode (`"hold"`):** Locks the camera at `k0` to give the viewer a deliberate visual breathing space.
* **Cut mode (`"cut"`):** Intentionally disables easing for a crisp 1-frame jump (**Cut Zoom-In** for dramatic shock or **Cut Zoom-Out** for a wide reveal).

## 5. Remotion Implementation (`src/utils/easing.ts`)

```ts
import { Easing, interpolate } from "remotion";

export const SmoothEasing = {
  // 1. Smooth Ease-In (exits / whip-ins)
  easeIn: Easing.bezier(0.55, 0.05, 0.85, 0.15),

  // 2. Smooth Ease-Out (punchy launch, soft settle — default for entrances)
  easeOut: Easing.bezier(0.16, 1, 0.3, 1),

  // 3. Smooth Ease-In-Out (element-to-element camera pans & maps)
  easeInOut: Easing.bezier(0.65, 0, 0.35, 1),

  // 4. Inverted S-Curve (fast entry -> mid-frame focus pause -> fast exit)
  easeOutIn: Easing.bezier(0.15, 0.85, 0.85, 0.15),
};

export const anim = (
  frame: number,
  inputRange: [number, number],
  outputRange: [number, number],
  easingFn = SmoothEasing.easeOut
): number =>
  interpolate(frame, inputRange, outputRange, {
    easing: easingFn,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
```

## 6. Quick Reference Table

| Motion Type | Recommended Curve | Bezier Values | Visual Purpose |
| :--- | :--- | :--- | :--- |
| **Card or Headline Entrance** | `Ease-Out` | `(0.16, 1, 0.3, 1)` | Instant eye-catch followed by a soft settle |
| **Element Exit or Whip Transition** | `Ease-In` | `(0.55, 0.05, 0.85, 0.15)` | Gentle start accelerating swiftly out of frame |
| **Camera Pan / Zoom Travel** | `Ease-In-Out` | `(0.65, 0, 0.35, 1)` | Cinematic, balanced travel between elements |
| **Pass-Through with Brief Focus** | `Ease-Out-In` | `(0.15, 0.85, 0.85, 0.15)` | Mid-frame slowdown for readability, then fast exit |
| **Dramatic Shock or Wide Reveal** | `Cut` (No Easing) | 1-frame jump | Intentional snap (`Cut Zoom-In` / `Cut Zoom-Out`) |
| **Archival Background Drift Only** | `Linear` | Straight line | Ultra-slow, constant ambient background motion |

## 7. v2.0 Camera Physics, Splines & Spring Extensions (`@propaganda/motion-engine`)

Implemented zero-dependency in `packages/motion-engine/src/easing.js` and `scene-runtime.js` (works identically in HyperFrames, Three.js, and Remotion):

1. **Perceptual Logarithmic Zoom (`lerpLogZoom`):** All smooth camera zoom transitions interpolate `Math.exp(lerp(Math.log(z0), Math.log(z1), p))` instead of linear arithmetic zoom, eliminating front-loaded scale distortion on deep zooms (`1x -> 3x`).
2. **Van Wijk & Nuij Optimal Hyperbolic Arc (`mode: "arc"`):** Uses `createVanWijkArc` (`rho = Math.SQRT2`) for long pans across maps, evidence boards, and wide documents—pulling out smoothly along a perceptual arc during travel and diving cleanly onto the destination.
3. **Catmull-Rom Continuous Spline (`mode: "spline"`):** Eliminates zero-velocity stalls at intermediate waypoints when flying continuously through `3+` consecutive evidence nodes.
4. **Analytical Damped Spring Presets (`solveSpring` & `SPRING_PRESETS`):** Seek-safe closed-form harmonic oscillator bridging Section 3 secondary follow-through:
   - `cardSettle` (`stiffness: 210, damping: 24, mass: 1.0`) — crisp card/document landing without cartoon bounce.
   - `shadowLag` (`stiffness: 150, damping: 21, mass: 1.15, delaySec: 0.045`) — 2–3 frame delayed shadow/backing settle.
   - `pinBounce` (`stiffness: 320, damping: 15, mass: 0.85`) — tactile physical micro-overshoot for pushpins, stamps, tape, and map markers.
5. **Organic Micro-Drift on `hold` (`noise2D` / `microDrift`):** Deterministic 2D C2-quintic gradient noise keeps `hold` locks breathing subtly without repetitive sine loops, tapering smoothly to zero at keyframe boundaries so coordinate continuity never breaks.
6. **Velocity-Gated 180° Shutter Motion Blur (`computeCameraVelocityBlur`):** Directional SVG `<feGaussianBlur>` engages automatically only during high-speed whip pans / fast zooms and shuts off (`0px`) on calm moves so `360p` previews render at full speed.
