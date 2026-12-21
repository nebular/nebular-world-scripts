/** @import * as NS from "@nebular-world/script" */
// @ts-check

const
	MINIMUM_INTERVAL = 0.05,
    FULL_TURN = Math.PI * 2;

/** @satisfies {NS.ScriptManifest} */
const manifest = {
    api: 1,
    title: "Volcano Eruption",
    description: "Spawn burning rigid-body prefabs at random intervals; destroy each after its lifetime and clean up when disabled.",
    inputs: {
        rockPrefab: {type: "prefab", label: "Rock prefab", default: "volcano-rock"},
        minInterval: {type: "number", label: "Minimum interval (s)", default: 0.5, min: 0.05},
        maxInterval: {type: "number", label: "Maximum interval (s)", default: 2, min: 0.05},
        lifetime: {type: "number", label: "Rock lifetime (s)", default: 12, min: 0.1},
        maxRocks: {type: "number", label: "Maximum live rocks", default: 20, min: 1, max: 100},
        launchSpeed: {type: "number", label: "Launch speed (m/s)", default: 35, min: 1},
        spread: {type: "number", label: "Maximum angle from vertical (degrees)", default: 40, min: 0, max: 75},
        spin: {type: "number", label: "Maximum tumble (rad/s)", default: 4, min: 0},
        ventRadius: {type: "number", label: "Vent spawn radius (m)", default: 2, min: 0},
    },
};

/** Owns the runtime rocks emitted by one vent, including their disposal. */
class VolcanoEruption {
    #world;
    #entities;
    #origin;
    #inputs;
    #prefix;
    #rocks = [];
    #sequence = 0;
    #clock = 0;
    #remaining = 0;
    #position = [0, 0, 0];
    #velocity = [0, 0, 0];
    #angular = [0, 0, 0];

    /**
     * Cache the owner's world services and vent transform.
     * @param {NS.ScriptContext} context Script services.
     * @param {{rockPrefab:string,minInterval:number,maxInterval:number,lifetime:number,maxRocks:number,launchSpeed:number,spread:number,spin:number,ventRadius:number}} inputs Inspector settings.
     */
    constructor(context, inputs) {
        this.#world = context.world;
        this.#entities = context.entities;
        this.#origin = context.self.transform;
        this.#inputs = inputs;
        this.#prefix = context.self.id + "-rock-";
    }

    /** Schedule the next eruption whenever the owning vent becomes active. */
    OnEnable() {
        this.#remaining = this.#delay();
    }

    /**
     * Expire owned instances and emit at most one rock per frame without catch-up bursts.
     * @param {number} dt Elapsed simulation seconds.
     */
    Update(dt) {
        this.#clock += dt;

        const rocks = this.#rocks,
            entities = this.#entities;

        for (let i = rocks.length - 1; i >= 0; i--) {
            const rock = rocks[i],
                entity = entities.get(rock.id);

            if (entity && this.#clock < rock.expires) continue;

            if (entity) entity.destroy();

            rocks[i] = rocks[rocks.length - 1];
            rocks.pop();
        }

        this.#remaining -= dt;

        if (this.#remaining > 0) return;

        this.#remaining = this.#delay();

        if (rocks.length < Math.max(1, Math.floor(this.#inputs.maxRocks))) this.#spawn();
    }

    /** Calculate the next random delay, ordering the configured bounds if necessary. @returns {number} Delay in seconds. */
    #delay() {
        const inputs = this.#inputs,
            low = Math.max(MINIMUM_INTERVAL, Math.min(inputs.minInterval, inputs.maxInterval)),
            high = Math.max(low, inputs.minInterval, inputs.maxInterval);

        return low + Math.random() * (high - low);
    }

    /** Instantiate one prefab, set its initial world pose and velocities, and retain its expiry. */
    #spawn() {
        const inputs = this.#inputs,
            id = this.#world.spawnPrefab(inputs.rockPrefab, this.#prefix + ++this.#sequence),
            rock = this.#entities.require(id),
            body = rock.rigidbody;

        if (!body) {
            rock.destroy();

            throw new Error("Volcano rock prefab must have a Rigid Body on its root.");
        }

        const origin = this.#origin.worldPosition,
            angle = Math.random() * FULL_TURN,
            tilt = Math.random() * inputs.spread * Math.PI / 180,
            radius = Math.sqrt(Math.random()) * inputs.ventRadius,
            speed = inputs.launchSpeed * (0.8 + Math.random() * 0.2),
            horizontal = speed * Math.sin(tilt),
            position = this.#position,
            velocity = this.#velocity,
            angular = this.#angular;

        position[0] = origin[0] + Math.cos(angle) * radius;
        position[1] = origin[1];
        position[2] = origin[2] + Math.sin(angle) * radius;

        velocity[0] = Math.cos(angle) * horizontal;
        velocity[1] = speed * Math.cos(tilt);
        velocity[2] = Math.sin(angle) * horizontal;

        angular[0] = (Math.random() * 2 - 1) * inputs.spin;
        angular[1] = (Math.random() * 2 - 1) * inputs.spin;
        angular[2] = (Math.random() * 2 - 1) * inputs.spin;

        rock.transform.position = position;
        body.velocity = velocity;
        body.angularVelocity = angular;

        this.#rocks.push({id, expires: this.#clock + Math.max(0.1, inputs.lifetime)});
    }

    /** Destroy every surviving owned instance when the vent is deactivated. */
    OnDisable() {
        this.#clear();
    }

    /** Release owned instances when the behavior or its scene is removed. */
    OnDestroy() {
        this.#clear();
    }

    /** Dispose owned prefab roots through the entity lifecycle, including particles and physics. */
    #clear() {
        for (const rock of this.#rocks) this.#entities.get(rock.id)?.destroy();

        this.#rocks.length = 0;
    }
}

export {manifest, VolcanoEruption as default};
