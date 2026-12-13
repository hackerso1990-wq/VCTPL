import React, { useEffect, useRef, useState, useCallback } from 'react';
import Guacamole from '../../vendor/guacamole-common-js';
import {
  Monitor,
  Maximize2,
  Minimize2,
  RotateCw,
  Wifi,
  WifiOff,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  Maximize,
  Keyboard as KeyboardIcon,
  MousePointer,
  HelpCircle,
} from 'lucide-react';
import { StatusIndicator } from '../common/StatusIndicator';

interface DesktopViewProps {
  sessionId: string;
  nodeId: string;
  nodeName: string;
  ipAddress?: string;
  onClose?: () => void;
  onSwitchToTerminal?: () => void;
}

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export const DesktopView: React.FC<DesktopViewProps> = ({
  sessionId,
  nodeId,
  nodeName,
  ipAddress,
  onSwitchToTerminal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const displayContainerRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<any>(null);
  const tunnelRef = useRef<any>(null);
  const mouseRef = useRef<any>(null);
  const keyboardRef = useRef<any>(null);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState<number>(1.0);
  const [autoFit, setAutoFit] = useState(true);
  const [reconnectCount, setReconnectCount] = useState(0);

  // Keep updateScale in a ref to decouple connection lifecycle from layout re-renders
  const updateScaleRef = useRef<() => void>(() => {});

  // Auto-scale display to container
  const updateScale = useCallback(() => {
    if (!autoFit || !clientRef.current || !displayContainerRef.current) return;
    try {
      const display = clientRef.current.getDisplay();
      if (!display) return;
      const displayWidth = display.getWidth();
      const displayHeight = display.getHeight();
      if (!displayWidth || !displayHeight) return;

      const containerWidth = displayContainerRef.current.clientWidth - 32;
      const containerHeight = displayContainerRef.current.clientHeight - 32;

      if (containerWidth <= 0 || containerHeight <= 0) return;

      const scaleX = containerWidth / displayWidth;
      const scaleY = containerHeight / displayHeight;
      const newScale = Math.min(scaleX, scaleY, 1.25); // cap at 1.25x

      if (newScale > 0.1) {
        display.scale(newScale);
        setScale(newScale);
      }
    } catch {
      // display may not be ready yet
    }
  }, [autoFit]);

  useEffect(() => {
    updateScaleRef.current = updateScale;
  }, [updateScale]);

  // Connect Guacamole Tunnel & Client
  const connectGuacamole = useCallback(() => {
    if (!sessionId || !nodeId) return;

    // Clean up previous client
    if (clientRef.current) {
      try {
        clientRef.current.disconnect();
      } catch {}
      clientRef.current = null;
    }
    if (tunnelRef.current) {
      try {
        tunnelRef.current.disconnect();
      } catch {}
      tunnelRef.current = null;
    }
    if (mouseRef.current) {
      mouseRef.current.onmousedown = null;
      mouseRef.current.onmouseup = null;
      mouseRef.current.onmousemove = null;
      mouseRef.current = null;
    }
    if (keyboardRef.current) {
      keyboardRef.current.onkeydown = null;
      keyboardRef.current.onkeyup = null;
      keyboardRef.current.reset();
      keyboardRef.current = null;
    }

    if (displayContainerRef.current) {
      try {
        displayContainerRef.current.replaceChildren();
      } catch {
        displayContainerRef.current.innerHTML = '';
      }
    }

    setConnectionStatus('connecting');
    setErrorMessage(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/labs/${sessionId}/nodes/${nodeId}/desktop/`;

    try {
      // 1. Initialize WebSocket Tunnel
      const tunnel = new (Guacamole as any).WebSocketTunnel(wsUrl);
      tunnelRef.current = tunnel;

      // 2. Initialize Guacamole Client
      const client = new (Guacamole as any).Client(tunnel);
      clientRef.current = client;

      // 3. Attach Client Display to DOM
      const display = client.getDisplay();
      const displayElement = display.getElement();
      displayElement.style.margin = 'auto';
      displayElement.style.cursor = 'crosshair';
      displayElement.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.5)';
      displayElement.style.borderRadius = '4px';

      if (displayContainerRef.current) {
        displayContainerRef.current.appendChild(displayElement);
      }

      // 4. Set up Client State Change Listener
      client.onstatechange = (state: number) => {
        // State codes: 0=IDLE, 1=CONNECTING, 2=WAITING, 3=CONNECTED, 4=DISCONNECTING, 5=DISCONNECTED
        if (state === 3) {
          setConnectionStatus('connected');
          setErrorMessage(null);
          setTimeout(() => {
            if (updateScaleRef.current) {
              updateScaleRef.current();
            }
          }, 150);
        } else if (state === 5) {
          setConnectionStatus('disconnected');
        } else if (state === 1 || state === 2) {
          setConnectionStatus('connecting');
        }
      };

      // 5. Client Error Handler
      client.onerror = (status: any) => {
        setConnectionStatus('error');
        const code = status ? status.code : 0;
        let msg = 'حدث خطأ أثناء الاتصال بسطح المكتب.';
        if (code === 514 || code === 515) {
          msg = 'خادم سطح المكتب في الحاوية غير متاح حالياً (Connection Refused).';
        } else if (code === 517) {
          msg = 'فشلت المصادقة مع خادم سطح المكتب.';
        } else if (code === 521) {
          msg = 'انتهت مهلة استجابة سطح المكتب (Upstream Timeout).';
        } else if (status && status.message) {
          msg = status.message;
        }
        setErrorMessage(msg);
      };

      // 6. Tunnel Error Handler
      tunnel.onerror = (status: any) => {
        setConnectionStatus('error');
        setErrorMessage(
          status?.message ||
            'تعذر الاتصال بخادم سطح المكتب عبر مقبس الويب (WebSocket Error). تأكد من جاهزية حاوية المعمل وخادم الجلسات.'
        );
      };

      // 7. Mouse Input Handling
      const mouse = new (Guacamole as any).Mouse(displayElement);
      mouseRef.current = mouse;

      mouse.onmousedown = (mouseState: any) => {
        client.sendMouseState(mouseState);
      };
      mouse.onmouseup = (mouseState: any) => {
        client.sendMouseState(mouseState);
      };
      mouse.onmousemove = (mouseState: any) => {
        client.sendMouseState(mouseState);
      };

      // 8. Keyboard Input Handling
      const keyboard = new (Guacamole as any).Keyboard(displayContainerRef.current || document);
      keyboardRef.current = keyboard;

      keyboard.onkeydown = (keysym: number) => {
        client.sendKeyEvent(1, keysym);
        return false; // prevent browser shortcuts
      };
      keyboard.onkeyup = (keysym: number) => {
        client.sendKeyEvent(0, keysym);
      };

      // 9. Initiate connection with clean connect string
      client.connect('');
    } catch (err: any) {
      setConnectionStatus('error');
      setErrorMessage(err.message || 'تعذر تشغيل عميل Guacamole.');
    }
  }, [sessionId, nodeId]);

  useEffect(() => {
    connectGuacamole();

    const handleWindowResize = () => {
      if (updateScaleRef.current) {
        updateScaleRef.current();
      }
    };
    window.addEventListener('resize', handleWindowResize);

    // Setup ResizeObserver for smooth resizing on layout shifts
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && displayContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        if (updateScaleRef.current) {
          updateScaleRef.current();
        }
      });
      resizeObserver.observe(displayContainerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (clientRef.current) {
        try {
          clientRef.current.disconnect();
        } catch {}
        clientRef.current = null;
      }
      if (tunnelRef.current) {
        try {
          tunnelRef.current.disconnect();
        } catch {}
        tunnelRef.current = null;
      }
      if (mouseRef.current) {
        mouseRef.current.onmousedown = null;
        mouseRef.current.onmouseup = null;
        mouseRef.current.onmousemove = null;
        mouseRef.current = null;
      }
      if (keyboardRef.current) {
        keyboardRef.current.onkeydown = null;
        keyboardRef.current.onkeyup = null;
        try {
          keyboardRef.current.reset();
        } catch {}
        keyboardRef.current = null;
      }
      if (displayContainerRef.current) {
        try {
          displayContainerRef.current.replaceChildren();
        } catch {
          displayContainerRef.current.innerHTML = '';
        }
      }
    };
  }, [connectGuacamole, reconnectCount]);

  // Fullscreen management
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      setTimeout(updateScale, 150);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [updateScale]);

  // Zoom controls
  const handleZoomIn = () => {
    setAutoFit(false);
    if (!clientRef.current) return;
    const newScale = Math.min(scale + 0.1, 2.0);
    clientRef.current.getDisplay().scale(newScale);
    setScale(newScale);
  };

  const handleZoomOut = () => {
    setAutoFit(false);
    if (!clientRef.current) return;
    const newScale = Math.max(scale - 0.1, 0.4);
    clientRef.current.getDisplay().scale(newScale);
    setScale(newScale);
  };

  const handleResetZoom = () => {
    setAutoFit(true);
    setTimeout(updateScale, 50);
  };

  const handleSendCtrlAltDel = () => {
    if (!clientRef.current) return;
    // Keysyms: Ctrl (65507), Alt (65513), Delete (65535)
    clientRef.current.sendKeyEvent(1, 65507);
    clientRef.current.sendKeyEvent(1, 65513);
    clientRef.current.sendKeyEvent(1, 65535);
    setTimeout(() => {
      clientRef.current.sendKeyEvent(0, 65535);
      clientRef.current.sendKeyEvent(0, 65513);
      clientRef.current.sendKeyEvent(0, 65507);
    }, 100);
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-navy-950 rounded-xl border border-navy-750 overflow-hidden shadow-2xl transition-all duration-300 ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none' : 'h-[620px]'
      }`}
    >
      {/* Top Bar Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-navy-900 border-b border-navy-750 select-none">
        {/* Node info & Protocol */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400">
            <Monitor className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white font-mono">{nodeName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-navy-800 text-gold-400 border border-navy-700 font-mono">
                Guacamole 1.6.0
              </span>
            </div>
            <div className="text-[11px] text-gray-400 font-mono">
              سطح المكتب الرسومي • {ipAddress || 'شبكة المعمل المعزولة'}
            </div>
          </div>
        </div>

        {/* Status indicator */}
        <div className="flex items-center gap-2">
          {connectionStatus === 'connected' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>متصل</span>
            </div>
          )}
          {connectionStatus === 'connecting' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              <span>جاري الاتصال...</span>
            </div>
          )}
          {connectionStatus === 'disconnected' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-500/10 border border-gray-500/30 text-gray-400 text-xs">
              <span className="w-2 h-2 rounded-full bg-gray-400" />
              <span>مغلق</span>
            </div>
          )}
          {connectionStatus === 'error' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>خطأ</span>
            </div>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1">
          {/* Send Ctrl+Alt+Del */}
          <button
            onClick={handleSendCtrlAltDel}
            disabled={connectionStatus !== 'connected'}
            title="إرسال Ctrl+Alt+Del"
            className="px-2 py-1.5 rounded-lg text-xs font-mono text-gray-300 hover:text-white hover:bg-navy-800 disabled:opacity-40 transition-colors border border-navy-750"
          >
            Ctrl+Alt+Del
          </button>

          {/* Zoom Out */}
          <button
            onClick={handleZoomOut}
            disabled={connectionStatus !== 'connected'}
            title="تصغير"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-800 disabled:opacity-40 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          {/* Zoom In */}
          <button
            onClick={handleZoomIn}
            disabled={connectionStatus !== 'connected'}
            title="تكبير"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-800 disabled:opacity-40 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {/* Auto Fit Scale */}
          <button
            onClick={handleResetZoom}
            disabled={connectionStatus !== 'connected'}
            title="ملاءمة الشاشة تلقائياً"
            className={`p-1.5 rounded-lg transition-colors ${
              autoFit
                ? 'text-gold-400 bg-gold-500/10 border border-gold-500/20'
                : 'text-gray-400 hover:text-white hover:bg-navy-800'
            }`}
          >
            <Maximize className="w-4 h-4" />
          </button>

          {/* Reconnect Button */}
          <button
            onClick={() => setReconnectCount((prev) => prev + 1)}
            title="إعادة الاتصال"
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-800 transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-800 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Display Area */}
      <div className="flex-1 relative bg-navy-950 flex items-center justify-center overflow-hidden p-4 focus:outline-none select-none">
        {/* Isolated Guacamole Canvas Viewport (Zero React children to prevent reconciliation clashes) */}
        <div
          ref={displayContainerRef}
          tabIndex={0}
          className="w-full h-full flex items-center justify-center overflow-auto focus:outline-none cursor-default"
          onClick={() => displayContainerRef.current?.focus()}
        />

        {/* Loading Overlay */}
        {connectionStatus === 'connecting' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-navy-950/90 backdrop-blur-sm space-y-4 pointer-events-auto">
            <div className="relative">
              <div className="w-14 h-14 rounded-full border-4 border-gold-400/20 border-t-gold-400 animate-spin" />
              <Monitor className="w-6 h-6 text-gold-400 absolute inset-0 m-auto" />
            </div>
            <div className="text-center space-y-1">
              <h4 className="text-sm font-bold text-white">جاري إنشاء النفق الرسومي...</h4>
              <p className="text-xs text-gray-400 font-mono">
                تفاوض بروتوكول Guacamole عبر المقبس الآمن إلى {nodeName}
              </p>
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {connectionStatus === 'error' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-navy-950/95 backdrop-blur-sm p-6 space-y-4 text-center pointer-events-auto">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h4 className="text-base font-bold text-white">تعذر الاتصال بسطح المكتب الرسومي</h4>
              <p className="text-xs text-rose-300 font-mono leading-relaxed">{errorMessage}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReconnectCount((prev) => prev + 1)}
                className="px-4 py-2 rounded-lg bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold text-xs flex items-center gap-2 transition-colors shadow-lg shadow-gold-500/20"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>إعادة محاولة الاتصال</span>
              </button>
              {onSwitchToTerminal && (
                <button
                  type="button"
                  onClick={onSwitchToTerminal}
                  className="px-3.5 py-2 rounded-lg border border-navy-700 bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <span>التبديل إلى الطرفية النصية</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Disconnected Overlay */}
        {connectionStatus === 'disconnected' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-navy-950/95 p-6 space-y-3 text-center pointer-events-auto">
            <WifiOff className="w-10 h-10 text-gray-500" />
            <h4 className="text-sm font-bold text-white">تم إغلاق اتصال سطح المكتب</h4>
            <p className="text-xs text-gray-400 max-w-sm">
              انتهت جلسة العرض الرسومي أو تم إغلاق النفق.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReconnectCount((prev) => prev + 1)}
                className="px-3.5 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-gold-400 hover:bg-navy-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>إعادة فتح سطح المكتب</span>
              </button>
              {onSwitchToTerminal && (
                <button
                  type="button"
                  onClick={onSwitchToTerminal}
                  className="px-3.5 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-gray-300 hover:text-white hover:bg-navy-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <span>فتح الطرفية</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Info Bar */}
      <div className="px-4 py-1.5 bg-navy-900/80 border-t border-navy-800 flex items-center justify-between text-[11px] text-gray-400 select-none">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <MousePointer className="w-3 h-3 text-gold-400" />
            <span>التحكم بالفأرة مفعل</span>
          </span>
          <span className="flex items-center gap-1">
            <KeyboardIcon className="w-3 h-3 text-gold-400" />
            <span>لوحة المفاتيح مدمجة</span>
          </span>
        </div>
        <div className="font-mono text-gray-500">
          مقياس العرض: {Math.round(scale * 100)}% {autoFit && '(تلقائي)'}
        </div>
      </div>
    </div>
  );
};
