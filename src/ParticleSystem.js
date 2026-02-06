
import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

export class ParticleSystem {
    constructor(scene, count = 5000) {
        this.scene = scene;
        this.count = count;
        this.geometry = new THREE.BufferGeometry();
        this.material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.15, // Slightly larger particles
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending
        });

        this.particles = new THREE.Points(this.geometry, this.material);
        this.scene.add(this.particles);

        this.noise3D = createNoise3D();
        this.time = 0;

        this.initParticles();
    }

    initParticles() {
        const positions = new Float32Array(this.count * 3);
        const targetPositions = new Float32Array(this.count * 3);

        for (let i = 0; i < this.count; i++) {
            // Initial random positions within a sphere
            const r = 5 * Math.cbrt(Math.random());
            const theta = Math.random() * 2 * Math.PI;
            const phi = Math.acos(2 * Math.random() - 1);

            const x = r * Math.sin(phi) * Math.cos(theta);
            const y = r * Math.sin(phi) * Math.sin(theta);
            const z = r * Math.cos(phi);

            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;

            // Initial target is null (fluid mode)
            targetPositions[i * 3] = 0;
            targetPositions[i * 3 + 1] = 0;
            targetPositions[i * 3 + 2] = 0;
        }

        this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.geometry.setAttribute('target', new THREE.BufferAttribute(targetPositions, 3)); // For text shape

        // Store original positions for reference/fluid mode
        this.originalPositions = positions.slice();

        // State
        this.mode = 'fluid'; // 'fluid' or 'morph'
        this.morphAlpha = 0; // 0 = fluid, 1 = target
    }

    morphTo(targetPoints) {
        // targetPoints is an array of Vector3 or flat array
        const targetAttr = this.geometry.attributes.target;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            // Distribute target points cyclically if we have fewer points than particles
            const targetIndex = i % targetPoints.length;

            if (targetPoints[i] instanceof THREE.Vector3) {
                targetAttr.array[i3] = targetPoints[targetIndex].x;
                targetAttr.array[i3 + 1] = targetPoints[targetIndex].y;
                targetAttr.array[i3 + 2] = targetPoints[targetIndex].z;
            } else {
                // Assuming flat array if not vector3 objects, though logic below assumes array of vectors mostly
                // Let's assume input is array of Vector3 for simplicity, or we handle it in main.js
                // Fallback if needed
                targetAttr.array[i3] = targetPoints[targetIndex].x || 0;
                targetAttr.array[i3 + 1] = targetPoints[targetIndex].y || 0;
                targetAttr.array[i3 + 2] = targetPoints[targetIndex].z || 0;
            }
        }

        targetAttr.needsUpdate = true;
        this.mode = 'morph';
    }

    update(deltaTime) {
        this.time += deltaTime * 0.5;
        const positions = this.geometry.attributes.position.array;
        const targets = this.geometry.attributes.target.array;

        // Animate morphAlpha
        const targetAlpha = this.mode === 'morph' ? 1 : 0;
        this.morphAlpha += (targetAlpha - this.morphAlpha) * 2.0 * deltaTime;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;

            // Current position
            let cx = positions[i3];
            let cy = positions[i3 + 1];
            let cz = positions[i3 + 2];

            // Safety check: if NaN, reset to center
            if (Number.isNaN(cx) || Number.isNaN(cy) || Number.isNaN(cz)) {
                cx = 0; cy = 0; cz = 0;
            }

            if (this.mode === 'morph') {
                const tx = targets[i3];
                const ty = targets[i3 + 1];
                const tz = targets[i3 + 2];

                // Safety check for target
                if (!Number.isNaN(tx)) {
                    // Lerp towards target
                    cx += (tx - cx) * 3.0 * deltaTime;
                    cy += (ty - cy) * 3.0 * deltaTime;
                    cz += (tz - cz) * 3.0 * deltaTime;

                    // Jitter
                    const jitter = 0.005;
                    cx += (Math.random() - 0.5) * jitter;
                    cy += (Math.random() - 0.5) * jitter;
                    cz += (Math.random() - 0.5) * jitter;
                }
            } else {
                // Fluid mode
                // Apply noise to current position
                // Check if we are transitioning back to fluid?
                // For now, simpler fluid logic: 
                // Evolve position around starting position or just flow?

                // We rely on the current position for noise evolution
                const scale = 0.5;
                const noiseX = this.noise3D(cy * scale, cz * scale, this.time);
                const noiseY = this.noise3D(cx * scale, cz * scale, this.time + 100);
                const noiseZ = this.noise3D(cx * scale, cy * scale, this.time + 200);

                cx += noiseX * 0.05;
                cy += noiseY * 0.05;
                cz += noiseZ * 0.05;

                // Soft bounds
                const d = Math.sqrt(cx * cx + cy * cy + cz * cz);
                if (d > 8) {
                    const f = -0.01 * (d - 8);
                    cx += cx / d * f;
                    cy += cy / d * f;
                    cz += cz / d * f;
                }
            }

            positions[i3] = cx;
            positions[i3 + 1] = cy;
            positions[i3 + 2] = cz;
        }

        this.geometry.attributes.position.needsUpdate = true;
    }
}
