/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{enabled: boolean, color: string, intensity: number, distance: number, angle: number, penumbra: number, decay: number}} Inputs */
/** @typedef {{register: (plug: PooledLightPlug) => void, unregister: (id: string) => void}} PoolManager */
export const manifest = {
	api: 1,
	title: "Pooled Light Plug",
	inputs: {
		enabled: {type: "boolean", label: "Wants On", default: true},
		color: {type: "color", label: "Color", default: "#ffffff", noalpha: true, hex: true},
		intensity: {type: "number", label: "Intensity", default: 1, min: 0},
		distance: {type: "number", label: "Range", default: 10, min: 0},
		angle: {type: "number", label: "Spot Angle", default: 60, min: 0, max: 180},
		penumbra: {type: "range", label: "Penumbra", default: 0, min: 0, max: 1, step: 0.01},
		decay: {type: "number", label: "Decay", default: 2, min: 0}
	}
};

const GLOBAL = /** @type {typeof globalThis & {PooledObjectManager?: PoolManager}} */ (globalThis);

export default class PooledLightPlug {

	/** @param {NS.ScriptContext} context @param {Inputs} inputs */
	constructor(context, inputs) {
		/** @type {PoolManager | undefined} */
		this.manager = undefined;
		this.inputs = inputs;
		this.context = context;
		this.requested = inputs.enabled;
		this.context.log.info("Construct", context.self.id);
		this.rater = 0;
	}

	get id() {
		return this.context.self.id;
	}

	get wantsOn() {
		return this.requested;
	}

	set wantsOn(value) {
		this.requested = value;
	}

	worldPosition = () => this.context.self.transform.worldPosition;

	/** @param {NS.Entity} lightInstance */
	attach(lightInstance) {
		this.context.log.info("Attach", lightInstance, "me", this.context.self.id);
		lightInstance.setParent(this.context.self.id);
		lightInstance.transform.position = [0, 0, 0];
		lightInstance.light?.set({
			color: this.inputs.color,
			intensity: this.inputs.intensity,
			distance: this.inputs.distance,
			angle: this.inputs.angle,
			penumbra: this.inputs.penumbra,
			decay: this.inputs.decay
		});
		this.lightInstance = lightInstance;
	};

	/** @param {NS.Entity} lightInstance */
	detach(lightInstance) {
		this.context.log.info("Detach", lightInstance, "me", this.context.self.id);
		if (lightInstance.light) lightInstance.light.intensity = 0;
		this.lightInstance = null;
	};

	/** @param {number} dt */
	Update(dt) {

		if (this.rater++ % 4) return;

		const
			camera = this.context.camera.origin,
			position = this.context.self.transform.worldPosition,
			x = position[0] - camera[0],
			y = position[1] - camera[1],
			z = position[2] - camera[2],

			cullDistance = this.manager?.cullDistance * 0.5,
			distance = Math.sqrt(x*x + y*y + z*z),
			distanceAttenuation = distance < cullDistance ? 1 : (distance - cullDistance) / cullDistance,
			totalIntensity = (0.7 + Math.random() * 0.3) * distanceAttenuation;

			this.lightInstance?.light?.set({intensity:totalIntensity});


	}

	OnEnable() {
		this.manager = GLOBAL.PooledObjectManager;
		this.manager?.register(this);
	}

	OnDisable() {
		this.manager?.unregister(this.context.self.id);
		this.manager = undefined;
	}

	OnDestroy() {
		this.manager?.unregister(this.context.self.id);
	}
}
