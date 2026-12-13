import React, { useEffect, useRef, useState } from 'react';

interface DigitalGlobeProps {
  className?: string;
  size?: number;
  showTelemetry?: boolean;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
  baseRadius: number;
  isHub: boolean;
  hubType?: 'gold' | 'cyan' | 'white';
}

interface ArcConnection {
  fromIndex: number;
  toIndex: number;
  pulseProgress: number;
  pulseSpeed: number;
  colorType: 'gold' | 'cyan';
}

export const DigitalGlobe: React.FC<DigitalGlobeProps> = ({
  className = '',
  size = 580,
  showTelemetry = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [actualSize, setActualSize] = useState<number>(size);
  const [activeNodeCount, setActiveNodeCount] = useState<number>(342);

  // Responsive container measurement
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const availableWidth = rect.width || size;
        // Clamp size between 320 and 640
        const computed = Math.min(Math.max(availableWidth, 320), 620);
        setActualSize(computed);
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [size]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Check user preference for reduced motion
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    // HiDPI Scaling
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = actualSize * dpr;
    canvas.height = actualSize * dpr;
    canvas.style.width = `${actualSize}px`;
    canvas.style.height = `${actualSize}px`;

    const sphereRadius = actualSize * 0.40;
    const focalLength = actualSize * 1.25;

    // Generate points on sphere using Fibonacci distribution (340 points for rich global density)
    const numPoints = 340;
    const phi = Math.PI * (3 - Math.sqrt(5)); // Golden ratio angle
    const points: Point3D[] = [];

    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      // Key cyber hub classification
      const isHub = i % 11 === 0;
      let hubType: 'gold' | 'cyan' | 'white' = 'gold';
      if (i % 33 === 0) hubType = 'cyan';
      else if (i % 22 === 0) hubType = 'white';

      points.push({
        x: x * sphereRadius,
        y: y * sphereRadius,
        z: z * sphereRadius,
        baseRadius: isHub ? 2.6 : 1.2,
        isHub,
        hubType,
      });
    }

    // Connect select hubs with dynamic Great-Circle Arcs
    const hubIndices = points
      .map((p, idx) => (p.isHub ? idx : -1))
      .filter((idx) => idx !== -1);

    const arcs: ArcConnection[] = [];
    for (let i = 0; i < hubIndices.length; i++) {
      const from = hubIndices[i];
      const to = hubIndices[(i + 4) % hubIndices.length];
      arcs.push({
        fromIndex: from,
        toIndex: to,
        pulseProgress: (i / hubIndices.length),
        pulseSpeed: 0.004 + (i % 4) * 0.002,
        colorType: i % 3 === 0 ? 'cyan' : 'gold',
      });
    }

    // State for continuous rotation & interactive drag / mouse movement
    let rotX = 0.22; // Natural tilt (~12.6 deg)
    let rotY = 0;
    let velX = 0;
    let velY = 0.0025; // Gentle baseline rotation
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let animationFrameId: number;
    let isVisible = true;

    // Pointer handlers for desktop mouse and mobile touch
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      isDragging = true;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      lastPointerX = clientX;
      lastPointerY = clientY;
    };

    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

      if (isDragging) {
        const dx = clientX - lastPointerX;
        const dy = clientY - lastPointerY;
        rotY += dx * 0.007;
        rotX += dy * 0.007;
        velY = dx * 0.002;
        velX = dy * 0.002;
        lastPointerX = clientX;
        lastPointerY = clientY;
      }
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener('mousedown', onPointerDown);
      window.addEventListener('mousemove', onPointerMove);
      window.addEventListener('mouseup', onPointerUp);
      container.addEventListener('touchstart', onPointerDown, { passive: true });
      window.addEventListener('touchmove', onPointerMove, { passive: true });
      window.addEventListener('touchend', onPointerUp);
    }

    // Visibility Observer to pause when scrolled out of view
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible = entry.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    // 3D Matrix Vector rotation helpers
    const rotateX = (x: number, y: number, z: number, angle: number) => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return { x, y: y * cos - z * sin, z: y * sin + z * cos };
    };

    const rotateY = (x: number, y: number, z: number, angle: number) => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return { x: x * cos + z * sin, y, z: -x * sin + z * cos };
    };

    // Main 60fps render loop
    const render = () => {
      if (!isVisible) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      const centerX = actualSize / 2;
      const centerY = actualSize / 2;

      // Handle continuous rotation & inertia decay
      if (!isDragging && !prefersReducedMotion) {
        rotY += velY;
        rotX += velX;
        // Damping towards baseline slow rotation
        velY += (0.0025 - velY) * 0.03;
        velX += (0 - velX) * 0.03;
        // Clamp pitch tilt between -0.8 and 0.8 rad
        rotX = Math.max(-0.8, Math.min(0.8, rotX));
      }

      // 1. Atmospheric Radial Glow Core
      const ambientGlow = ctx.createRadialGradient(
        centerX,
        centerY,
        sphereRadius * 0.15,
        centerX,
        centerY,
        sphereRadius * 1.35
      );
      ambientGlow.addColorStop(0, 'rgba(221, 179, 94, 0.16)');
      ambientGlow.addColorStop(0.35, 'rgba(0, 229, 153, 0.10)');
      ambientGlow.addColorStop(0.70, 'rgba(0, 210, 255, 0.08)');
      ambientGlow.addColorStop(1, 'rgba(7, 11, 20, 0)');

      ctx.fillStyle = ambientGlow;
      ctx.beginPath();
      ctx.arc(centerX, centerY, sphereRadius * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // 2. Projected 3D Points
      interface TransformedPoint {
        x2d: number;
        y2d: number;
        z: number;
        scale: number;
        orig: Point3D;
      }

      const projected: TransformedPoint[] = [];

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const rY = rotateY(p.x, p.y, p.z, rotY);
        const rX = rotateX(rY.x, rY.y, rY.z, rotX);

        const scale = focalLength / (focalLength + rX.z);
        const x2d = centerX + rX.x * scale;
        const y2d = centerY + rX.y * scale;

        projected.push({
          x2d,
          y2d,
          z: rX.z,
          scale,
          orig: p,
        });
      }

      // 3. Dual Concentric Orbit Rings (Defense Shells)
      const renderOrbitRing = (radiusMult: number, tiltOffset: number, color: string, dashes: number[]) => {
        ctx.beginPath();
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const r = sphereRadius * radiusMult;
          const rx = Math.cos(theta) * r;
          const ry = 0;
          const rz = Math.sin(theta) * r;

          const rY = rotateY(rx, ry, rz, rotY * 0.5 + tiltOffset);
          const rX = rotateX(rY.x, rY.y, rY.z, rotX + tiltOffset * 0.4);
          const scale = focalLength / (focalLength + rX.z);
          const x2d = centerX + rX.x * scale;
          const y2d = centerY + rX.y * scale;

          if (i === 0) ctx.moveTo(x2d, y2d);
          else ctx.lineTo(x2d, y2d);
        }
        ctx.strokeStyle = color;
        ctx.setLineDash(dashes);
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);
      };

      // Ring 1: Equatorial defense perimeter
      renderOrbitRing(1.18, 0, 'rgba(198, 161, 91, 0.22)', [4, 6]);
      // Ring 2: Polar inclined orbit
      renderOrbitRing(1.28, 0.65, 'rgba(56, 189, 248, 0.16)', [2, 8]);

      // 4. Render Great-Circle Arcs & Flowing Data Pulses
      arcs.forEach((arc) => {
        const p1 = projected[arc.fromIndex];
        const p2 = projected[arc.toIndex];
        if (!p1 || !p2) return;

        // Skip back-facing invisible arcs
        if (p1.z < -sphereRadius * 0.45 && p2.z < -sphereRadius * 0.45) return;

        const midX = (p1.x2d + p2.x2d) / 2;
        const midY = (p1.y2d + p2.y2d) / 2 - 24 * p1.scale;

        const avgZ = (p1.z + p2.z) / 2;
        const alpha = Math.max(0.08, (avgZ + sphereRadius) / (sphereRadius * 2));

        // Draw Arc Line
        ctx.beginPath();
        ctx.moveTo(p1.x2d, p1.y2d);
        ctx.quadraticCurveTo(midX, midY, p2.x2d, p2.y2d);

        if (arc.colorType === 'cyan') {
          ctx.strokeStyle = `rgba(0, 210, 255, ${Math.min(0.45, alpha * 0.45)})`;
        } else {
          ctx.strokeStyle = `rgba(221, 179, 94, ${Math.min(0.5, alpha * 0.5)})`;
        }
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Animated traveling packet pulse
        if (!prefersReducedMotion) {
          arc.pulseProgress = (arc.pulseProgress + arc.pulseSpeed) % 1;
        }
        const t = arc.pulseProgress;
        const oneMinusT = 1 - t;
        const pulseX =
          oneMinusT * oneMinusT * p1.x2d +
          2 * oneMinusT * t * midX +
          t * t * p2.x2d;
        const pulseY =
          oneMinusT * oneMinusT * p1.y2d +
          2 * oneMinusT * t * midY +
          t * t * p2.y2d;

        ctx.beginPath();
        ctx.arc(pulseX, pulseY, 2.5 * p1.scale, 0, Math.PI * 2);

        if (arc.colorType === 'cyan') {
          ctx.fillStyle = '#00D2FF';
          ctx.shadowColor = '#00F293';
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = '#ECCB85';
        }
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 5. Render Points sorted by depth (Back-to-Front)
      const sorted = [...projected].sort((a, b) => a.z - b.z);

      for (let i = 0; i < sorted.length; i++) {
        const pt = sorted[i];
        const isFacing = pt.z > -sphereRadius * 0.15;
        const depthNorm = (pt.z + sphereRadius) / (sphereRadius * 2); // 0 to 1

        const radius = Math.max(
          0.8,
          pt.orig.baseRadius * pt.scale * (0.65 + depthNorm * 0.7)
        );

        ctx.beginPath();
        ctx.arc(pt.x2d, pt.y2d, radius, 0, Math.PI * 2);

        if (pt.orig.isHub) {
          if (isFacing) {
            if (pt.orig.hubType === 'cyan') {
              ctx.fillStyle = '#00D2FF';
              ctx.shadowColor = '#00F2FE';
            } else if (pt.orig.hubType === 'white') {
              ctx.fillStyle = '#FFFFFF';
              ctx.shadowColor = '#FDF7EB';
            } else {
              ctx.fillStyle = '#ECCB85';
              ctx.shadowColor = '#DDB35E';
            }
            ctx.shadowBlur = 9;
          } else {
            ctx.fillStyle = 'rgba(221, 179, 94, 0.4)';
            ctx.shadowBlur = 0;
          }
        } else {
          ctx.shadowBlur = 0;
          if (isFacing) {
            ctx.fillStyle = `rgba(248, 250, 252, ${0.5 + depthNorm * 0.5})`;
          } else {
            ctx.fillStyle = `rgba(29, 42, 72, ${0.25 + depthNorm * 0.3})`;
          }
        }

        ctx.fill();
        ctx.shadowBlur = 0;
      }

      ctx.restore();
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
      if (container) {
        container.removeEventListener('mousedown', onPointerDown);
        window.removeEventListener('mousemove', onPointerMove);
        window.removeEventListener('mouseup', onPointerUp);
        container.removeEventListener('touchstart', onPointerDown);
        window.removeEventListener('touchmove', onPointerMove);
        window.removeEventListener('touchend', onPointerUp);
      }
    };
  }, [actualSize]);

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center justify-center select-none cursor-grab active:cursor-grabbing ${className}`}
      role="img"
      aria-label="الكرة الرقمية التفاعلية لشبكة التدريب السيبراني VCTP"
    >
      {/* 3D Canvas Sphere */}
      <canvas ref={canvasRef} className="block pointer-events-auto" />

      {/* Floating Global Tech Telemetry Cards */}
      {showTelemetry && (
        <>
          {/* Top-Right Floating Telemetry: Primary Academic Node */}
          <div className="absolute top-2 right-2 sm:top-6 sm:right-6 pointer-events-none z-20 animate-fade-in">
            <div className="p-3.5 rounded-2xl bg-navy-900/80 backdrop-blur-xl border border-white/[0.09] shadow-2xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <div>
                <div className="text-[11px] font-bold text-white flex items-center gap-1.5 font-mono">
                  <span>VCTP-HUB :: SANA'A</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-bold">ONLINE</span>
                </div>
                <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                  Latency: 0.8ms • PTY Stream
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Left Floating Telemetry: Protocol & Sandbox Status */}
          <div className="absolute bottom-4 left-2 sm:bottom-8 sm:left-6 pointer-events-none z-20 animate-fade-in">
            <div className="p-3.5 rounded-2xl bg-navy-900/80 backdrop-blur-xl border border-gold-500/35 shadow-gold-sm shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-navy-850 border border-gold-500/40 flex items-center justify-center text-gold-400 font-mono text-xs font-bold">
                TCP
              </div>
              <div>
                <div className="text-[11px] font-bold text-white font-mono flex items-center gap-1.5">
                  <span>ISOLATED SANDBOX</span>
                  <span className="text-[9px] text-emerald-400 font-sans font-bold">معزول 100%</span>
                </div>
                <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                  Docker Cgroups & Linux Bridge
                </div>
              </div>
            </div>
          </div>

          {/* Interaction Hint */}
          <div className="absolute -bottom-2 right-1/2 translate-x-1/2 pointer-events-none z-10 hidden sm:block">
            <span className="text-[10px] text-gray-500 font-mono bg-navy-950/60 backdrop-blur-sm px-2.5 py-1 rounded-full border border-navy-800">
              اسحب للتدوير ⇄ Interactive 3D Orbit
            </span>
          </div>
        </>
      )}

      {/* Atmospheric depth background */}
      <div className="absolute inset-0 pointer-events-none rounded-full bg-gradient-to-t from-navy-950/40 via-transparent to-transparent" />
    </div>
  );
};
