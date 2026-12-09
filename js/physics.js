(function (global) {
  'use strict';

  const EPS = 1e-6;

  function vec(x, y) {
    return { x, y };
  }

  function add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y };
  }

  function sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y };
  }

  function mul(a, s) {
    return { x: a.x * s, y: a.y * s };
  }

  function dot(a, b) {
    return a.x * b.x + a.y * b.y;
  }

  function cross(a, b) {
    return a.x * b.y - a.y * b.x;
  }

  function len(a) {
    return Math.hypot(a.x, a.y);
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function norm(a) {
    const l = Math.hypot(a.x, a.y);
    if (l < EPS) return { x: 1, y: 0 };
    return { x: a.x / l, y: a.y / l };
  }

  function reflect(dir, normal) {
    const d = norm(dir);
    const n = norm(normal);
    const k = 2 * dot(d, n);
    return norm({ x: d.x - k * n.x, y: d.y - k * n.y });
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radToDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  /**
   * Intersects ray (ox, oy) + t * (dx, dy) (t > minT) with line segment (ax, ay) -> (bx, by).
   * Returns { t, u, point } or null.
   */
  function raySegmentIntersect(origin, dir, a, b, minT = 2.0) {
    const v1 = sub(origin, a);
    const v2 = sub(b, a);
    const v3 = { x: -dir.y, y: dir.x };
    const d = dot(v2, v3);
    if (Math.abs(d) < EPS) return null;
    const t = cross(v2, v1) / d;
    const u = dot(v1, v3) / d;
    if (t >= minT && u >= 0 && u <= 1) {
      return {
        t,
        u,
        point: {
          x: origin.x + dir.x * t,
          y: origin.y + dir.y * t
        }
      };
    }
    return null;
  }

  /**
   * Intersects ray (origin + t * dir, dir normalized) with circle (center, radius).
   * Returns { t, point, closestDist } or null.
   */
  function rayCircleIntersect(origin, dir, center, radius, minT = 2.0) {
    const oc = sub(origin, center);
    const b = dot(oc, dir);
    const c = dot(oc, oc) - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    let t = -b - sqrtD;
    if (t < minT) {
      t = -b + sqrtD;
    }
    if (t < minT) return null;

    // Closest distance from ray line to circle center for accuracy grading
    const proj = Math.max(0, -b);
    const closestPt = { x: origin.x + dir.x * proj, y: origin.y + dir.y * proj };
    const closestDist = dist(closestPt, center);

    return {
      t,
      point: {
        x: origin.x + dir.x * t,
        y: origin.y + dir.y * t
      },
      closestDist
    };
  }

  /**
   * Closest distance from a ray to a point (for miss hints & accuracy %).
   */
  function rayToPointDistance(origin, dir, pt) {
    const toPt = sub(pt, origin);
    const proj = dot(toPt, dir);
    if (proj <= 0) return dist(origin, pt);
    const closest = { x: origin.x + dir.x * proj, y: origin.y + dir.y * proj };
    return dist(closest, pt);
  }

  function aabbOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  global.GC = global.GC || {};
  global.GC.Physics = {
    EPS,
    vec,
    add,
    sub,
    mul,
    dot,
    cross,
    len,
    dist,
    norm,
    reflect,
    clamp,
    degToRad,
    radToDeg,
    raySegmentIntersect,
    rayCircleIntersect,
    rayToPointDistance,
    aabbOverlap,
    pointInRect
  };
})(window);
