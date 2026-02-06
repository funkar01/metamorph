import * as THREE from 'three';

export class ShapeGenerator {
    static generatePoints(keyword, count = 5000) {
        const key = keyword.toUpperCase();
        let geometry = null;
        let scale = 1.0;

        if (key === 'BALL' || key === 'SPHERE') {
            geometry = new THREE.SphereGeometry(1, 32, 32);
            scale = 4.0;
        } else if (key === 'CUBE' || key === 'BOX') {
            geometry = new THREE.BoxGeometry(1, 1, 1);
            scale = 4.0;
        } else if (key === 'APPLE') {
            geometry = new THREE.SphereGeometry(1, 32, 32);
            scale = 4.0;

            // Modify geometry to look like an apple
            const positions = geometry.attributes.position;
            const v = new THREE.Vector3();
            for (let i = 0; i < positions.count; i++) {
                v.fromBufferAttribute(positions, i);

                // Simple apple shaping logic
                // 1. Squash slightly
                // 2. Taper bottom
                // 3. Indent top

                // To indent top: If y is high, pull it down towards center
                // Normalized Y is -1 to 1
                const len = v.length();
                const angle = Math.atan2(Math.sqrt(v.x * v.x + v.z * v.z), v.y); // Angle from Y axis (0 is top)

                // Indent top (angle near 0)
                if (Math.abs(v.y) > 0.5) {
                    // Indent top and bottom
                    // The closer to the pole (x,z near 0), the more we pull in
                    const distFromCenter = Math.sqrt(v.x * v.x + v.z * v.z);
                    if (distFromCenter < 0.5) {
                        v.y *= 0.7; // Squash poles
                        // Pull 'r' in
                        v.x *= (0.8 + 0.2 * distFromCenter);
                        v.z *= (0.8 + 0.2 * distFromCenter);
                    }
                }

                positions.setXYZ(i, v.x, v.y, v.z);
            }
            // Recalculate normals if needed, but for particles we don't care
        }

        if (!geometry) return null;

        // Sample points
        const points = [];
        const positions = geometry.attributes.position;
        // Naive random sampling from vertices (works well for regular high-segment geometries)
        // or just use all vertices if count matches?
        // Let's use weighted random triangle sampling for better uniformity.

        // Actually, geometries might not have index if simple? 
        // Sphere and Box usually have index.
        const mathGeometry = geometry.toNonIndexed(); // Make life easier
        const posArray = mathGeometry.attributes.position.array;
        const vertexCount = posArray.length / 3;

        for (let i = 0; i < count; i++) {
            // Random triangle
            const triIdx = Math.floor(Math.random() * (vertexCount / 3));
            const i0 = triIdx * 3 * 3;

            const a = new THREE.Vector3(posArray[i0], posArray[i0 + 1], posArray[i0 + 2]);
            const b = new THREE.Vector3(posArray[i0 + 3], posArray[i0 + 4], posArray[i0 + 5]);
            const c = new THREE.Vector3(posArray[i0 + 6], posArray[i0 + 7], posArray[i0 + 8]);

            // Random point on triangle
            let r1 = Math.random();
            let r2 = Math.random();
            if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }

            const p = new THREE.Vector3();
            p.addScaledVector(a, 1 - r1 - r2);
            p.addScaledVector(b, r1);
            p.addScaledVector(c, r2);

            p.multiplyScalar(scale);
            points.push(p);
        }

        geometry.dispose();
        if (mathGeometry !== geometry) mathGeometry.dispose();

        return points;
    }
}
