/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{prefab?: string, capacity: number, cullDistance: number, updateInterval: number}} Inputs */
/** @typedef {{id: string, wantsOn: boolean, worldPosition: () => readonly number[], attach: (entity: NS.Entity) => void, detach: (entity: NS.Entity) => void}} PoolPlug */

export const manifest = {
	api: 1,
	title: "Pooled Object Manager",
	inputs: {
		prefab: {type: "prefab", label: "Pooled Prefab", optional: true},
		capacity: {type: "number", label: "Capacity", default: 8, min: 1},
		cullDistance: {type: "number", label: "Cull Distance", default: 30, min: 0},
		updateInterval: {type: "number", label: "Update Interval", default: 0.5, min: 0.05}
	}
};

const GLOBAL = /** @type {typeof globalThis & {PooledObjectManager?: PooledObjectManager}} */ (globalThis);

export default class PooledObjectManager {
	/** @param {NS.ScriptContext} context @param {Inputs} inputs */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
		/** @type {Map<string, PoolPlug>} */
		this.plugs = new Map();
		/** @type {Map<string, string>} */
		this.assignments = new Map();
		/** @type {string[]} */
		this.instances = [];
		this.initialized = new Set();
		this.elapsed = 0;
	}

	Awake() {

		if (GLOBAL.PooledObjectManager && GLOBAL.PooledObjectManager !== this) {
			throw new Error("Only one Pooled Object Manager may be active");
		}
		GLOBAL.PooledObjectManager = this;

		if (!this.inputs.prefab) return;
		const capacity = Math.max(1, Math.floor(this.inputs.capacity));
		const base = `@pool/${encodeURIComponent(this.context.self.id)}`;

		for (let index = 0; index < capacity; index++) {
			const id = `${base}/${index}`;
			this.instances.push(id);
			if (!this.context.entities.exists(id)) {
				this.context.world.spawnPrefab(this.inputs.prefab, id);
			}
		}
	}

	get cullDistance() {
		return this.inputs.cullDistance;
	}

	/** @param {PoolPlug} plug */
	register(plug) {
		this.plugs.set(plug.id, plug);
	}

	/** @param {string} id */
	unregister(id) {
		this.release(id);
		this.plugs.delete(id);
	}

	/** @param {number} dt */
	Update(dt) {
		this.elapsed += dt;
		if (this.elapsed < this.inputs.updateInterval) return;
		this.elapsed = 0;

		for (const id of this.instances) {
			const entity = this.context.entities.get(id);
			if (entity && !this.initialized.has(id)) {
				if (entity.light) {
					entity.setEnabled(true);
					entity.light.intensity = 0;
				}
				else entity.setEnabled(false);
				this.initialized.add(id);
			}
		}

		const 
			camera = this.context.camera.origin,
			limit = this.inputs.cullDistance * this.inputs.cullDistance,
			ranked = [...this.plugs.values()]
				.filter((plug) => plug.wantsOn)
				.map((plug) => {
					const 
						position = plug.worldPosition(),
						x = position[0] - camera[0],
						y = position[1] - camera[1],
						z = position[2] - camera[2];
					return {plug, distance: x * x + y * y + z * z};
				})
				.filter(({distance}) => distance < limit)
				.sort((a, b) => a.distance - b.distance)
				.slice(0, this.instances.length),

			wanted = new Set(ranked.map(({plug}) => plug.id));

		for (const id of [...this.assignments.keys()]) {
			if (!wanted.has(id)) this.release(id);
		}

		const 
			used = new Set(this.assignments.values()),
			free = this.instances.filter((id) => !used.has(id) && this.context.entities.get(id));

		for (const {plug} of ranked) {
			if (this.assignments.has(plug.id)) continue;
			const instanceId = free.shift();
			if (!instanceId) break;
			const entity = this.context.entities.get(instanceId);
			if (!entity) continue;
			plug.attach(entity);
			this.assignments.set(plug.id, instanceId);
		}
	}

	/** @param {string} plugId */
	release(plugId) {

		const instanceId = this.assignments.get(plugId);
		if (!instanceId) return;

		const 
			entity = this.context.entities.get(instanceId),
			plug = this.plugs.get(plugId);

		if (entity && plug) plug.detach(entity);
		else if (entity?.light) entity.light.intensity = 0;
		else entity?.setEnabled(false);

		this.assignments.delete(plugId);
	}

	releaseAll() {
		for (const id of [...this.assignments.keys()]) this.release(id);
	}

	OnDisable() {
		this.releaseAll();
	}

	OnDestroy() {
		this.releaseAll();
		if (GLOBAL.PooledObjectManager === this) delete GLOBAL.PooledObjectManager;
	}
}
