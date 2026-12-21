# Nebular World Reference Scripts

Ready-to-use scripting examples for [Nebular World](https://nebular.world). Copy a behavior into your world to get started, then adapt it to your project. The collection covers player controls, vehicles, lighting, and scenery effects. Each example below lists the components, assets, or scene references it needs.

## Use a script in your world

1. Copy the example’s `.mjs` file into your world’s `assets/scripts/` folder.
2. In the Nebular World editor, assign the file to a **Script** resource. Add a behavior to the intended entity’s **Scripts** component and select that resource.
3. Set the behavior’s inputs in the Inspector. Match any input actions, camera IDs, entities, or prefabs to your scene using the setup notes below.
4. Enter Play mode to try it. If you edit the file externally, use **Reload Script** in the Script resource inspector before testing again.

Learn more about scene setup and the scripting API in the [Nebular World documentation](https://nebular.world/doc/).

## Script reference

| Script | What it does | Scene setup |
| --- | --- | --- |
| [Desktop player](play-desktop/player.mjs) | Moves and turns a character relative to the camera, handles jumping and landing, and switches between normal and carry animations. Exposes move and jump controls on touch devices. | Attach to a Character entity. Configure move and jump actions and match the animation inputs to the character’s Animator states. |
| [Drone flight](play-desktop/drone-flight.mjs) | Flies a physics-driven aircraft with throttle, braking, pitch, bank, and yaw. Supports cockpit and chase views and exposes a flight stick and thrust on touch devices. | Give the aircraft a Rigid Body and colliders. Assign cockpit and chase cameras that target it, and configure the flight input actions. |
| [XR player](play-xr/player-xr.mjs) | Moves a character relative to the headset, applies headset tracking movement, and supports snap turning and jumping. | Attach to a Character in an XR scene and configure move, turn, and jump actions. Set the snap-turn angle in the Inspector. |
| [Cybertruck](vehicles/cybertruck.mjs) | Lets the player enter and drive a vehicle, steer, brake, reverse, switch driving views, and exit. Exposes driving controls on touch devices. | Set up a Raycast Vehicle with wheels and an entry interaction. Assign a driving camera, an optional alternate camera, an exit marker, and the vehicle input actions. |
| [Train ride](vehicles/train-ride.mjs) | Boards or leaves a train through an interaction and switches to an authored interior camera for the ride. | Attach to the train entity with the boarding interaction. Enter the interior camera ID in the behavior. |
| [Walkable train ride](vehicles/train-ride-inside.mjs) | Places the character at a boarding marker and lets them walk inside the moving train. An exit interaction detaches the character and places them at the exit marker. | Provide a train interior with floor and wall colliders, a camera that follows the character, boarding and exit markers, and an interior exit interaction. |
| [Color change](misc/color-change.mjs) | Cycles the color of the entity’s first renderer material during play. | Attach to an entity with a material in the first Renderer slot. |
| [Day and night](misc/day-night.mjs) | Runs a day/night cycle that moves the sun, blends sky and fog colors, and changes nighttime sign and fixture lighting. | Attach to the sky dome. The example uses scene-specific IDs for the sun, sign, and fixture lights. Update the constants at the top of the file to match your scene. |
| [Dome video projection](misc/dome-video-projection.mjs) | Remaps a curved screen’s UVs so it can display a rectangular video from an authored viewing direction. | Attach to a curved screen mesh with a video material. Set the viewing direction, video aspect ratio, and ceiling correction. |
| [Face player](misc/face-player.mjs) | Turns an entity to face the selected player or other target as it moves. | Assign the target entity in the Inspector. |
| [Lava UV flow](misc/lava-uv-flow.mjs) | Scrolls a terrain’s emissive lava textures and the surface maps that share their UVs. | Use WebGPU, select a terrain with an emissive surface, and set its U and V scroll speeds. |
| [Light flicker](misc/light-flicker.mjs) | Varies a light’s intensity over time for effects such as a flame or a flickering fixture. | Attach to an entity with a realtime Light and set the maximum flicker ratio. |
| [Rotate entity](misc/rotate-me.mjs) | Spins the entire entity around its local Y axis during play. | Attach to the entity you want to spin. |
| [Rotate model node](misc/rotate-node.mjs) | Spins a selected part of a model, such as a propeller or fan. The spin vector defines the local axis and speed. | Attach to the Model entity, select a subnode, and enter a spin vector in degrees per second. |
| [Torch](misc/torch.mjs) | Starts a torch’s particle effect when the player approaches and stops it when they leave. | Attach to the entity with the particle emitter. Select the player and set the activation distance. |
| [Volcano eruption](misc/volcano-eruption.mjs) | Launches tumbling rock prefabs from a vent at random intervals and removes them after their lifetime. | Place the behavior at the vent and assign a rock prefab with a dynamic Rigid Body on its root. Set the launch speed, spread, and maximum live rocks. |
| [Brick wall](misc/wall-brick.mjs) | Creates a 10 × 10 grid of instances and gives each instance a different region of the texture. | Attach to a suitable instanced mesh. The script replaces any existing instances on that entity when it starts. |
| [Light pool manager](advanced/light-pool.mjs) | Reuses a fixed number of realtime lights, assigning them to the closest enabled fixtures within range of the active camera. | Add one manager to the scene and assign a light prefab. Use the pooled light behavior on each fixture. |
| [Pooled light fixture](advanced/pooled-light.mjs) | Registers a fixture with the pool and applies its color, intensity, range, and beam settings whenever it borrows a light. | Attach to each fixture location and use it with the light pool manager. |
