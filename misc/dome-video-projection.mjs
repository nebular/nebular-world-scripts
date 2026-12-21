// @ts-check

/** @import { Mesh, ScriptContext, ScriptManifest } from "@nebular-world/script" */

/** @satisfies {ScriptManifest} */
export const manifest = {
	api: 1,
	title: "Dome Video Projection",
	icon: "film",
	description: "Project rectangular video onto a curved screen from a fixed viewing direction.",
	inputs: {
		yaw: {type: "number", label: "Viewing Direction (°)", default: -142.4, step: 1},
		aspect: {type: "number", label: "Video Width / Height", default: 16 / 9, min: 0.1, step: 0.01},
		ceilingCurve: {type: "range", label: "Ceiling Correction", default: 0.85, min: 0, max: 1, step: 0.05},
	},
};

export default class DomeVideoProjection {
	/** @type {{mesh: Mesh, original: Mesh["geometry"], projected: Mesh["geometry"]} | undefined} */
	#projection;

	/**
	 * @param {ScriptContext} context Runtime context.
	 * @param {{yaw: number, aspect: number, ceilingCurve: number}} inputs Viewing angle, video aspect ratio, and ceiling correction.
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	OnEnable() {
		this.#apply();
	}

	Start() {
		this.#apply();
	}

	OnDisable() {
		const projection = this.#projection;
		if (!projection) return;

		if (projection.mesh.geometry === projection.projected) {
			projection.mesh.geometry = projection.original;
		}

		projection.projected.dispose();
		this.#projection = undefined;
	}

	/** Assign an independent UV projection once the dome mesh is available. */
	#apply() {
		if (this.#projection) return;

		const mesh = /** @type {Mesh | undefined} */ (this.context.self.visual.getObjectByProperty("isMesh", true));
		if (!mesh) return;

		const original = mesh.geometry;
		const positions = original.getAttribute("position");
		if (!positions?.count) return;

		const {Vector3, BufferAttribute} = this.context.three;
		const point = new Vector3();
		const angle = this.inputs.yaw * Math.PI / 180;
		const rightX = Math.cos(angle);
		const rightZ = -Math.sin(angle);
		const uv = new Float32Array(positions.count * 2);
		let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;

		mesh.updateWorldMatrix(true, false);
		for (let i = 0; i < positions.count; i++) {
			point.set(positions.getX(i), positions.getY(i), positions.getZ(i)).applyMatrix4(mesh.matrixWorld);
			const x = point.x * rightX + point.z * rightZ;
			left = Math.min(left, x);
			right = Math.max(right, x);
			bottom = Math.min(bottom, point.y);
			top = Math.max(top, point.y);
			uv[i * 2] = x;
			uv[i * 2 + 1] = point.y;
		}

		const width = right - left;
		const height = top - bottom;
		if (width === 0 || height === 0) return;

		const aspect = this.inputs.aspect;
		const frameWidth = Math.max(width, height * aspect);
		const frameHeight = frameWidth / aspect;
		const centerX = (left + right) * 0.5;
		const ceilingCurve = this.inputs.ceilingCurve;

		for (let i = 0; i < uv.length; i += 2) {
			const heightFraction = Math.min(1, Math.max(0, (uv[i + 1] - bottom) / height));
			// A hemisphere's height is the sine of its elevation. Allocate more video rows near the crown.
			const elevationFraction = Math.asin(heightFraction) * (2 / Math.PI);
			const videoHeight = heightFraction + (elevationFraction - heightFraction) * ceilingCurve;

			uv[i] = 0.5 + (uv[i] - centerX) / frameWidth;
			uv[i + 1] = 0.5 + (videoHeight - 0.5) * height / frameHeight;
		}

		// Primitive geometry can be shared. Only this mesh should receive the new UVs.
		const projected = original.clone();
		projected.setAttribute("uv", new BufferAttribute(uv, 2));
		mesh.geometry = projected;
		this.#projection = {mesh, original, projected};
	}
}
