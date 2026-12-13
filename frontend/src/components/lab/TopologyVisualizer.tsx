import React from 'react';
import {
  Server,
  Terminal,
  Shield,
  Cpu,
  HardDrive,
  Network,
  Radio,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../common/Card';
import { Badge } from '../common/Badge';
import { LabContainerNode } from '../../types';

interface TopologyVisualizerProps {
  nodes: LabContainerNode[];
  activeNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  networkBridgeName?: string;
}

export const TopologyVisualizer: React.FC<TopologyVisualizerProps> = ({
  nodes,
  activeNodeId,
  onSelectNode,
  networkBridgeName = 'vctp-isolated-bridge',
}) => {
  return (
    <Card variant="cyber" className="p-0 overflow-hidden border-navy-750">
      <CardHeader className="bg-navy-900 border-b border-navy-750 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Network className="w-4 h-4 text-gold-400" />
          <div>
            <CardTitle className="text-sm">تخطيط الشبكة المعزولة (Topology Architecture)</CardTitle>
            <p className="text-[11px] text-gray-400 mt-0.5">
              شبكة افتراضية داخلية مغلقة ومعزولة بنظام Cgroups وNetfilter
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="gold" size="sm">
            <Radio className="w-3 h-3 ml-1 animate-pulse" />
            <span className="font-mono text-[10px]">{networkBridgeName}</span>
          </Badge>
          <span className="text-xs text-gray-400 font-mono">Isolated L2/L3 Bridge</span>
        </div>
      </CardHeader>

      <CardContent className="p-5">
        {/* Visual Network Bus / Central Line */}
        <div className="relative mb-5 pb-2">
          <div className="h-0.5 w-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 rounded-full opacity-40 shadow-gold-sm" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-navy-900 px-3 py-0.5 rounded-full border border-gold-500/40 text-[10px] text-gold-400 font-mono flex items-center gap-1.5 shadow-navy-sm">
            <Shield className="w-3 h-3 text-gold-400" />
            <span>Isolated Security Subnet</span>
          </div>
        </div>

        {/* Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {nodes.map((node) => {
            const nodeName = node.name || node.component_name || 'node';
            const isAttacker =
              (node.role || '').toLowerCase().includes('attacker') ||
              nodeName.toLowerCase().includes('attacker') ||
              nodeName.toLowerCase().includes('pentest') ||
              nodeName.toLowerCase().includes('box');
            const isSelected = activeNodeId === node.id;
            const nodeStatus = node.status || 'RUNNING';

            return (
              <div
                key={node.id}
                onClick={() => onSelectNode(node.id)}
                className={`relative rounded-xl border p-4 transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-navy-850 border-gold-500 shadow-gold-sm'
                    : 'bg-navy-900 border-navy-750 hover:border-gold-500/40 hover:bg-navy-850/60'
                }`}
              >
                {/* Connection line indicator to top bus */}
                <div
                  className={`absolute -top-5 left-1/2 w-0.5 h-5 transition-colors ${
                    isSelected ? 'bg-gold-400 shadow-gold-sm' : 'bg-navy-750'
                  }`}
                />

                <div className="flex items-start justify-between mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                        isAttacker
                          ? 'bg-gold-500/15 text-gold-400 border-gold-500/30'
                          : 'bg-amber-950/40 text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {isAttacker ? <Terminal className="w-4 h-4" /> : <Server className="w-4 h-4" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white text-xs font-mono">{nodeName}</span>
                        {isSelected && (
                          <span className="text-[10px] bg-gold-500 text-navy-950 font-bold px-1.5 py-0.2 rounded font-sans">
                            الطرفية النشطة
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-gray-400 font-mono mt-0.5 block">
                        IP: <strong className="text-gray-200">{node.ip_address || 'DHCP (شبكة الحاوية)'}</strong>
                      </span>
                    </div>
                  </div>

                  <Badge variant={nodeStatus === 'RUNNING' ? 'running' : 'default'} size="sm" dot>
                    {nodeStatus}
                  </Badge>
                </div>

                {/* Specs footer inside card */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-navy-750 text-[11px] text-gray-400 font-mono">
                  <div className="flex items-center gap-1">
                    <Cpu className="w-3 h-3 text-gold-400" />
                    <span>Cores: {node.cpu_limit ? String(node.cpu_limit) : '0.5'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <HardDrive className="w-3 h-3 text-gold-400" />
                    <span>RAM: {node.memory_limit || (node.ram_limit_mb ? `${node.ram_limit_mb}MB` : '128MB')}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
