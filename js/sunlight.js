(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class SunlightSystem {
    constructor() {
      this.emitters = [];
      this.segments = [];
      this.animTime = 0;
    }

    setEmitters(emitters) {
      this.emitters = emitters.map((e) => ({
        x: e.x,
        y: e.y,
        dir: P.norm(e.dir),
        label: e.label || 'SUN'
      }));
    }

    /**
     * Traces all sunlight rays against reflectors, receivers, and terrain obstacles.
     */
    trace(reflectors, receivers, blockerSegments, worldW, worldH) {
      this.segments = [];

      for (const r of reflectors) {
        r.isLit = false;
        r.lastIncidentDir = null;
        r.lastReflectedDir = null;
        r.lastHitPoint = null;
      }
      for (const rec of receivers) {
        rec.beginFrame();
      }

      const maxBounces = 8;

      for (const emitter of this.emitters) {
        let origin = { x: emitter.x, y: emitter.y };
        let dir = P.norm(emitter.dir);
        let lastReflectorId = null;
        const passedRelays = new Set();

        for (let bounce = 0; bounce < maxBounces; bounce++) {
          let bestT = Infinity;
          let bestHit = null;

          // 1. Check world bounds
          const bounds = [
            [{ x: 0, y: 0 }, { x: worldW, y: 0 }],
            [{ x: worldW, y: 0 }, { x: worldW, y: worldH }],
            [{ x: worldW, y: worldH }, { x: 0, y: worldH }],
            [{ x: 0, y: worldH }, { x: 0, y: 0 }]
          ];
          for (const [ba, bb] of bounds) {
            const hit = P.raySegmentIntersect(origin, dir, ba, bb, 1.5);
            if (hit && hit.t < bestT) {
              bestT = hit.t;
              bestHit = { type: 'bound', point: hit.point };
            }
          }

          // 2. Check terrain / ice cliff blocker segments
          for (const seg of blockerSegments) {
            const hit = P.raySegmentIntersect(origin, dir, seg.a, seg.b, 2.0);
            if (hit && hit.t < bestT) {
              bestT = hit.t;
              bestHit = { type: 'wall', point: hit.point };
            }
          }

          // 3. Check parabolic reflectors
          for (const refl of reflectors) {
            if (refl.id === lastReflectorId) continue;
            const { a, b } = refl.getEndpoints();
            const hit = P.raySegmentIntersect(origin, dir, a, b, 2.0);
            if (hit && hit.t < bestT) {
              bestT = hit.t;
              bestHit = { type: 'reflector', reflector: refl, point: hit.point };
            }
          }

          // 4. Check solar receivers (both standard & translucent relay crystals)
          // Note: check near-misses for reflected beams on receivers
          if (bounce > 0) {
            for (const rec of receivers) {
              const d = P.rayToPointDistance(origin, dir, { x: rec.x, y: rec.y });
              rec.registerNearMiss(d);
            }
          }

          let relayHitCandidate = null;
          for (const rec of receivers) {
            if (passedRelays.has(rec.id)) continue;
            const hit = P.rayCircleIntersect(origin, dir, { x: rec.x, y: rec.y }, rec.targetZoneRadius, 2.0);
            if (hit && hit.t < bestT) {
              if (rec.isRelayCrystal) {
                if (!relayHitCandidate || hit.t < relayHitCandidate.t) {
                  relayHitCandidate = { rec, hit };
                }
              } else {
                bestT = hit.t;
                bestHit = { type: 'receiver', receiver: rec, point: hit.point, closestDist: hit.closestDist };
              }
            }
          }

          // If a translucent relay crystal was crossed BEFORE bestT, illuminate it and split segment cleanly
          if (relayHitCandidate && relayHitCandidate.hit.t < bestT) {
            const { rec, hit } = relayHitCandidate;
            rec.registerRayHit(hit.closestDist);
            this.segments.push({
              x1: origin.x,
              y1: origin.y,
              x2: rec.x,
              y2: rec.y,
              bounce,
              hitType: 'relay',
              dir
            });
            passedRelays.add(rec.id);
            origin = { x: rec.x + dir.x * (rec.targetZoneRadius + 2), y: rec.y + dir.y * (rec.targetZoneRadius + 2) };
            // Do not consume bounce budget for pass-through crystal
            bounce--;
            continue;
          }

          if (!bestHit) break;

          this.segments.push({
            x1: origin.x,
            y1: origin.y,
            x2: bestHit.point.x,
            y2: bestHit.point.y,
            bounce,
            hitType: bestHit.type,
            dir
          });

          if (bestHit.type === 'receiver') {
            bestHit.receiver.registerRayHit(bestHit.closestDist);
            break;
          } else if (bestHit.type === 'reflector') {
            const refl = bestHit.reflector;
            const n = refl.getNormal();
            // Reflective front check: incoming ray must strike front face (dot(dir, n) < 0)
            if (P.dot(dir, n) < -0.05) {
              const reflectedDir = P.reflect(dir, n);
              refl.isLit = true;
              refl.lastIncidentDir = dir;
              refl.lastReflectedDir = reflectedDir;
              refl.lastHitPoint = bestHit.point;

              origin = {
                x: bestHit.point.x + reflectedDir.x * 1.5,
                y: bestHit.point.y + reflectedDir.y * 1.5
              };
              dir = reflectedDir;
              lastReflectorId = refl.id;
            } else {
              // Hit back housing of reflector: absorbed
              break;
            }
          } else {
            // Wall or bound
            break;
          }
        }
      }
    }

    update(dt) {
      this.animTime += dt;
    }

    draw(ctx) {
      ctx.save();

      // Draw sun emitters at sky entry points
      for (const emitter of this.emitters) {
        const g = ctx.createRadialGradient(emitter.x, emitter.y, 4, emitter.x, emitter.y, 34);
        g.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
        g.addColorStop(0.45, 'rgba(255, 212, 90, 0.6)');
        g.addColorStop(1, 'rgba(255, 212, 90, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(emitter.x, emitter.y, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFF6C8';
        ctx.beginPath();
        ctx.arc(emitter.x, emitter.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw traced light beam segments
      for (const seg of this.segments) {
        // Outer golden halo
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 90, 0.30)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Mid solar beam
        ctx.strokeStyle = 'rgba(255, 224, 120, 0.78)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Crisp inner core
        ctx.strokeStyle = '#FFFBE0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Animated flowing photon pulses
        const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
        if (segLen > 12) {
          const ux = (seg.x2 - seg.x1) / segLen;
          const uy = (seg.y2 - seg.y1) / segLen;
          const spacing = 46;
          const offset = (this.animTime * 150) % spacing;
          ctx.fillStyle = '#FFFFFF';
          for (let d = offset; d < segLen; d += spacing) {
            ctx.beginPath();
            ctx.arc(seg.x1 + ux * d, seg.y1 + uy * d, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Impact spark on bounce / receiver
        if (seg.hitType === 'reflector' || seg.hitType === 'receiver' || seg.hitType === 'relay') {
          ctx.fillStyle = '#FFF6C8';
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.SunlightSystem = SunlightSystem;
})(window);
