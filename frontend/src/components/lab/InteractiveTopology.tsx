import React, { useState } from 'react';
import {
  Server,
  Terminal,
  Shield,
  Cpu,
  HardDrive,
  Network,
  Radio,
  ExternalLink,
  Globe,
  Lock,
  Layers,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { LabContainerNode } from '../../types';

interface InteractiveTopologyProps {
  nodes: LabContainerNode[];
  activeNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onOpenAction?: (action: 'terminal' | 'browser' | 'interceptor', node: LabContainerNode) => void;
  networkBridgeName?: string;
  sessionStatus?: string;
}

export const InteractiveTopology: React.FC<InteractiveTopologyProps> = ({
  nodes,
  activeNodeId,
  onSelectNode,
  onOpenAction,
  networkBridgeName = 'vctp-isolated-bridge',
  sessionStatus = 'RUNNING',
}) => {
  const [inspectedNodeId, setInspectedNodeId] = useState<string | null>(null);

  const inspectedNode = nodes.find((n) => n.id === inspectedNodeId) || null;

  return (
    <Card variant="cyber" className="p-0 overflow-hidden border-navy-750 bg-navy-950/80 shadow-2xl">
      <CardHeader className="bg-navy-900/90 border-b border-navy-750 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400 shadow-gold-sm">
            <Network className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm font-bold text-white">
                مخطط بيئة المحاكاة التفاعلية (Cyber Range Topology)
              </CardTitle>
              <Badge variant="gold" size="sm">
                LAB-01
              </Badge>
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              شبكة افتراضية معزولة L2/L3 Bridge بدون اتصال خارجي — محكومة بـ Netfilter & Cgroups
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-navy-950 px-3 py-1.5 rounded-lg border border-navy-750">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="font-mono text-xs text-gray-300 font-semibold">{networkBridgeName}</span>
            <span className="text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded font-sans">
              معزولة وآمنة
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        {/* Network Bus Visualization */}
        <div className="relative mb-8 pt-2">
          {/* Main Horizontal Bus Line */}
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500/30 via-gold-400/60 to-amber-500/30 rounded-full shadow-gold-sm" />

          {/* Central Security Gateway Hub Badge */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-navy-900 border border-gold-500/50 px-4 py-1.5 rounded-full flex items-center gap-2 shadow-2xl text-xs font-mono text-gold-400">
            <Shield className="w-3.5 h-3.5 text-gold-400" />
            <span className="font-bold">VCTP Isolated Security Network (172.20.0.0/24)</span>
          </div>
        </div>

        {/* Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {nodes.map((node) => {
            const nodeName = node.name || node.component_name || 'node';
            const isAttacker =
              (node.role || '').toLowerCase().includes('attacker') ||
              nodeName.toLowerCase().includes('kali') ||
              nodeName.toLowerCase().includes('box') ||
              !node.is_accessible_via_web;

            const isSelected = activeNodeId === node.id;
            const isInspecting = inspectedNodeId === node.id;
            const isRunning = (node.status || sessionStatus) === 'RUNNING';

            return (
              <div
                key={node.id}
                onClick={() => {
                  onSelectNode(node.id);
                  setInspectedNodeId(node.id);
                }}
                className={`relative rounded-xl border p-5 transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? isAttacker
                      ? 'bg-navy-900/90 border-gold-500 shadow-gold-md ring-1 ring-gold-500/50'
                      : 'bg-navy-900/90 border-amber-500 shadow-amber-sm ring-1 ring-amber-500/50'
                    : 'bg-navy-900/50 border-navy-750 hover:border-gold-500/40 hover:bg-navy-850/70'
                }`}
              >
                {/* Vertical Cable to the Network Bus */}
                <div
                  className={`absolute -top-8 left-1/2 -translate-x-1/2 w-0.5 h-8 transition-colors ${
                    isSelected ? (isAttacker ? 'bg-gold-400' : 'bg-amber-400') : 'bg-navy-700'
                  }`}
                >
                  <div
                    className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full ${
                      isSelected ? (isAttacker ? 'bg-gold-400 animate-ping' : 'bg-amber-400 animate-ping') : 'bg-navy-600'
                    }`}
                  />
                </div>

                {/* Node Card Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center border shadow-inner ${
                        isAttacker
                          ? 'bg-gradient-to-br from-gold-500/20 to-navy-900 text-gold-400 border-gold-500/40'
                          : 'bg-gradient-to-br from-amber-500/20 to-navy-900 text-amber-400 border-amber-500/40'
                      }`}
                    >
                      {isAttacker ? <Terminal className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-white text-sm font-mono tracking-wide">
                          {nodeName}
                        </h4>
                        <span
                          className={`text-[10px] font-sans px-2 py-0.5 rounded-full font-semibold border ${
                            isAttacker
                              ? 'bg-gold-500/15 text-gold-400 border-gold-500/30'
                              : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          }`}
                        >
                          {isAttacker ? 'محطة المهاجم (Attacker)' : 'الهدف الضعيف (Target)'}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {node.label || (isAttacker ? 'Kali Linux Workstation' : 'DVWA Web Application')}
                      </p>
                    </div>
                  </div>

                  <Badge variant={isRunning ? 'running' : 'default'} size="sm" dot>
                    {isRunning ? 'RUNNING' : 'STOPPED'}
                  </Badge>
                </div>

                {/* Services & Capabilities Badges */}
                <div className="flex flex-wrap gap-1.5 my-3">
                  {isAttacker ? (
                    <>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        Bash PTY
                      </span>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        cURL Client
                      </span>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        NET_RAW
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        Apache 2.4 (Port 80)
                      </span>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        PHP 7.4
                      </span>
                      <span className="text-[10px] bg-navy-950 text-gray-300 border border-navy-750 px-2 py-0.5 rounded font-mono">
                        MariaDB SQL
                      </span>
                    </>
                  )}
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-navy-950/70 rounded-lg border border-navy-800 text-[11px] text-gray-300 font-mono mb-3.5">
                  <div className="flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-gold-400" />
                    <span>{node.cpu_limit ? `${node.cpu_limit} Core` : '0.5 Core'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-gold-400" />
                    <span>{node.memory_limit || (node.ram_limit_mb ? `${node.ram_limit_mb}MB` : '256MB')}</span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Internal DNS</span>
                  </div>
                </div>

                {/* Node Interactive Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-navy-750/70">
                  <div className="text-[11px] text-gray-400 font-mono">
                    IP: <strong className="text-gray-200">{node.component_name}</strong>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAttacker ? (
                      <Button
                        size="sm"
                        variant={isSelected ? 'primary' : 'outline'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectNode(node.id);
                          onOpenAction?.('terminal', node);
                        }}
                      >
                        <Terminal className="w-3 h-3 ml-1" />
                        <span>فتح الطرفية</span>
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNode(node.id);
                            onOpenAction?.('browser', node);
                          }}
                        >
                          <Globe className="w-3 h-3 ml-1 text-gold-400" />
                          <span>فتح DVWA</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNode(node.id);
                            onOpenAction?.('interceptor', node);
                          }}
                        >
                          <Layers className="w-3 h-3 ml-1 text-amber-400" />
                          <span>فاحص Burp</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Node Details Drawer */}
        {inspectedNode && (
          <div className="mt-6 p-4 rounded-xl bg-navy-900 border border-navy-750 text-xs animate-in fade-in duration-200">
            <div className="flex items-center justify-between mb-3 border-b border-navy-750 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-gold-400" />
                <span className="font-bold text-white text-xs">
                  تفاصيل العقدة المحددة: {inspectedNode.component_name}
                </span>
                <span className="text-gray-400 font-mono text-[11px]">
                  ({inspectedNode.component?.docker_image || 'غير محدد'})
                </span>
              </div>
              <button
                onClick={() => setInspectedNodeId(null)}
                className="text-gray-400 hover:text-white text-xs"
              >
                إغلاق
              </button>
            </div>

            <p className="text-gray-300 leading-relaxed text-[11px] mb-3">
              {inspectedNode.description ||
                'عقدة تشغيلية معزولة داخل بيئة الحاويات الآمنة، محكومة بقيود الموارد والصلاحيات لمنع أي وصول غير مصرح به.'}
            </p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-[11px]">
              <div className="p-2 rounded bg-navy-950 border border-navy-800">
                <span className="text-gray-500 block text-[10px]">Docker Image</span>
                <span className="text-gray-200 truncate block">{inspectedNode.component?.docker_image || 'غير محدد'}</span>
              </div>
              <div className="p-2 rounded bg-navy-950 border border-navy-800">
                <span className="text-gray-500 block text-[10px]">Container Name</span>
                <span className="text-gold-400 truncate block">{inspectedNode.component_name}</span>
              </div>
              <div className="p-2 rounded bg-navy-950 border border-navy-800">
                <span className="text-gray-500 block text-[10px]">Internal Port</span>
                <span className="text-gray-200 block">{inspectedNode.component?.internal_port ?? 80}/tcp</span>
              </div>
              <div className="p-2 rounded bg-navy-950 border border-navy-800">
                <span className="text-gray-500 block text-[10px]">Assigned Host Port</span>
                <span className="text-emerald-400 block">{inspectedNode.web_port || 'None (Internal only)'}</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
