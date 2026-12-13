import React from 'react';

interface WorldTelemetryMapProps {
  className?: string;
}

export const WorldTelemetryMap: React.FC<WorldTelemetryMapProps> = ({ className = '' }) => {
  return (
    <div className={`relative w-full h-full min-h-[160px] overflow-hidden rounded-xl flex items-center justify-center ${className}`}>
      {/* Dark stylized SVG World Map matching the CyberInclude screenshot */}
      <svg
        viewBox="0 0 1000 500"
        className="w-full h-full object-cover opacity-85 select-none"
        fill="currentColor"
      >
        <defs>
          <radialGradient id="pinGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#00E5FF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Continents Outline Path (Optimized High-Tech Stylized Vector) */}
        <g fill="#2A3854" opacity="0.8">
          {/* North America */}
          <path d="M150,90 Q180,70 230,85 Q280,110 270,160 Q250,190 220,200 Q200,220 180,240 Q160,200 130,170 Q120,130 150,90 Z" />
          <path d="M120,70 Q140,50 170,60 Q190,80 160,95 Z" />
          <path d="M220,50 Q260,40 290,60 Q270,80 230,70 Z" />

          {/* Central & South America */}
          <path d="M210,245 Q230,260 250,300 Q280,360 260,420 Q240,440 230,410 Q220,350 200,300 Q190,260 210,245 Z" />

          {/* Europe */}
          <path d="M470,90 Q510,80 540,100 Q560,130 540,160 Q500,170 470,140 Q450,110 470,90 Z" />
          <path d="M440,80 Q460,70 470,90 Q450,110 430,95 Z" />

          {/* Africa */}
          <path d="M460,180 Q520,170 560,210 Q580,270 550,330 Q510,380 480,350 Q460,290 440,240 Q440,200 460,180 Z" />

          {/* Middle East & Central Asia */}
          <path d="M550,160 Q600,150 630,180 Q620,230 580,240 Q550,210 550,160 Z" />

          {/* Asia / Eurasia */}
          <path d="M570,80 Q660,60 760,80 Q850,110 840,180 Q780,220 720,210 Q660,180 620,140 Q580,120 570,80 Z" />
          <path d="M720,210 Q760,230 780,280 Q750,300 710,260 Z" />

          {/* Australia & Oceania */}
          <path d="M760,320 Q830,310 860,350 Q850,400 800,410 Q750,380 760,320 Z" />
          <path d="M860,390 Q890,390 880,420 Z" />
        </g>

        {/* Global Connection Network Vectors (Subtle Cyber Grid) */}
        <g stroke="#00E5FF" strokeWidth="0.8" opacity="0.3" strokeDasharray="3,3">
          <line x1="240" y1="140" x2="490" y2="120" />
          <line x1="490" y1="120" x2="580" y2="200" />
          <line x1="580" y1="200" x2="750" y2="150" />
          <line x1="580" y1="200" x2="520" y2="270" />
        </g>

        {/* Telemetry Target Pins (Matching the exact locations in CyberInclude screenshot) */}
        {/* Node 1: Europe Hub */}
        <g transform="translate(490, 120)">
          <circle cx="0" cy="0" r="14" fill="url(#pinGlow)" className="animate-ping" opacity="0.6" />
          <circle cx="0" cy="0" r="5" fill="#00E5FF" />
          <circle cx="0" cy="0" r="2" fill="#FFFFFF" />
          {/* Location Pin Icon */}
          <path d="M-6,-18 C-6,-24 6,-24 6,-18 C6,-13 0,-7 0,-7 C0,-7 -6,-13 -6,-18 Z" fill="#00E5FF" />
          <circle cx="0" cy="-18" r="2" fill="#0B132B" />
        </g>

        {/* Node 2: Middle East (VCTP Base - Sanaa / Riyadh) */}
        <g transform="translate(580, 200)">
          <circle cx="0" cy="0" r="16" fill="url(#pinGlow)" className="animate-pulse" opacity="0.8" />
          <circle cx="0" cy="0" r="5" fill="#00E5FF" />
          <circle cx="0" cy="0" r="2" fill="#FFFFFF" />
          {/* Location Pin Icon */}
          <path d="M-6,-18 C-6,-24 6,-24 6,-18 C6,-13 0,-7 0,-7 C0,-7 -6,-13 -6,-18 Z" fill="#00E5FF" />
          <circle cx="0" cy="-18" r="2" fill="#0B132B" />
        </g>

        {/* Node 3: North America (Cloud / Threat Intel) */}
        <g transform="translate(240, 140)">
          <circle cx="0" cy="0" r="4" fill="#00E5FF" opacity="0.8" />
          <circle cx="0" cy="0" r="1.5" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};
