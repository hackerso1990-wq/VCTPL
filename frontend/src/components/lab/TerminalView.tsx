import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import {
  Terminal as TerminalIcon,
  Maximize2,
  Minimize2,
  RotateCw,
  Trash2,
  Copy,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { StatusIndicator } from '../common/StatusIndicator';

interface TerminalViewProps {
  sessionId: string;
  nodeId: string;
  nodeName: string;
  ipAddress?: string;
  onClose?: () => void;
}

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export const TerminalView: React.FC<TerminalViewProps> = ({
  sessionId,
  nodeId,
  nodeName,
  ipAddress,
}) => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermInstance = useRef<Terminal | null>(null);
  const fitAddonInstance = useRef<FitAddon | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reconnectCount, setReconnectCount] = useState(0);

  const connectWebSocket = useCallback(() => {
    if (!sessionId || !nodeId) return;

    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }

    setConnectionStatus('connecting');
    setErrorMessage(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // When using Vite proxy or direct Django, window.location.host is used
    const wsUrl = `${protocol}//${window.location.host}/ws/labs/${sessionId}/nodes/${nodeId}/terminal/`;

    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onopen = () => {
      setConnectionStatus('connected');
      if (xtermInstance.current && fitAddonInstance.current) {
        fitAddonInstance.current.fit();
        const { cols, rows } = xtermInstance.current;
        ws.send(JSON.stringify({ type: 'resize', cols, rows }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'output' && typeof msg.data === 'string') {
          xtermInstance.current?.write(msg.data);
        } else if (msg.type === 'ready') {
          xtermInstance.current?.writeln(
            `\x1b[1;32m[+] ${msg.message || 'تم بدء جلسة الطرفية بنجاح.'}\x1b[0m\r\n`
          );
        } else if (msg.type === 'error') {
          xtermInstance.current?.writeln(
            `\r\n\x1b[1;31m[!] خطأ في الطرفية: ${msg.message}\x1b[0m\r\n`
          );
        }
      } catch (err) {
        // Fallback for raw text
        xtermInstance.current?.write(event.data);
      }
    };

    ws.onerror = () => {
      setConnectionStatus('error');
      setErrorMessage('فشل إنشاء اتصال مقبس الويب مع الحاوية.');
    };

    ws.onclose = (event) => {
      setConnectionStatus('disconnected');
      if (event.code === 4401) {
        setErrorMessage('انتهت الجلسة أو يجب تسجيل الدخول.');
      } else if (event.code === 4403) {
        setErrorMessage('غير مصرح بالوصول إلى هذه الحاوية أو أن الجلسة لم تعد نشطة.');
      } else if (event.code === 1011) {
        setErrorMessage('حدث خطأ داخلي أثناء التواصل مع حاوية Docker.');
      }
    };
  }, [sessionId, nodeId]);

  useEffect(() => {
    if (!terminalRef.current) return;

    // Initialize xterm.js
    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 14,
      lineHeight: 1.25,
      theme: {
        background: '#071426',
        foreground: '#F7F9FC',
        cursor: '#00D2FF',
        cursorAccent: '#071426',
        selectionBackground: 'rgba(8, 120, 249, 0.45)',
        black: '#0A192F',
        red: '#EF4444',
        green: '#10B981',
        yellow: '#F59E0B',
        blue: '#0878F9',
        magenta: '#8B5CF6',
        cyan: '#00D2FF',
        white: '#E2E8F0',
        brightBlack: '#475569',
        brightRed: '#F87171',
        brightGreen: '#34D399',
        brightYellow: '#FBBF24',
        brightBlue: '#38BDF8',
        brightMagenta: '#A78BFA',
        brightCyan: '#67E8F9',
        brightWhite: '#FFFFFF',
      },
      convertEol: true,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    term.open(terminalRef.current);
    fitAddon.fit();

    xtermInstance.current = term;
    fitAddonInstance.current = fitAddon;

    term.writeln('\x1b[1;36m====================================================\x1b[0m');
    term.writeln(`\x1b[1;36m VCTP Interactive Cyber Terminal: ${nodeName}\x1b[0m`);
    if (ipAddress) {
      term.writeln(`\x1b[1;30m IP: ${ipAddress} | Secure Isolated Network\x1b[0m`);
    }
    term.writeln('\x1b[1;36m====================================================\x1b[0m');

    // On user keyboard input
    term.onData((data) => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // On resize
    term.onResize(({ cols, rows }) => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'resize', cols, rows }));
      }
    });

    // Window resize listener
    const handleResize = () => {
      try {
        fitAddon.fit();
      } catch (e) {
        // ignore resize error on unmounted container
      }
    };
    window.addEventListener('resize', handleResize);

    connectWebSocket();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (socketRef.current) {
        socketRef.current.close();
      }
      term.dispose();
      xtermInstance.current = null;
      fitAddonInstance.current = null;
    };
  }, [nodeId, sessionId, reconnectCount, connectWebSocket, nodeName, ipAddress]);

  const handleClear = () => {
    xtermInstance.current?.clear();
  };

  const handleReconnect = () => {
    setReconnectCount((prev) => prev + 1);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    setTimeout(() => {
      fitAddonInstance.current?.fit();
    }, 150);
  };

  const copySelection = () => {
    const selection = xtermInstance.current?.getSelection();
    if (selection) {
      navigator.clipboard.writeText(selection);
    }
  };

  return (
    <div
      className={`flex flex-col bg-navy-950 border border-navy-800 rounded-xl overflow-hidden shadow-2xl transition-all ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'h-[520px] w-full'
      }`}
    >
      {/* Terminal Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-navy-900 border-b border-navy-800 select-none">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 ml-2">
            <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-yellow-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-green-500/80 inline-block" />
          </div>

          <div className="flex items-center gap-2 pr-2 border-r border-navy-800">
            <TerminalIcon className="w-4 h-4 text-cyber-cyan" />
            <span className="text-sm font-bold text-white font-mono">{nodeName}</span>
            {ipAddress && (
              <span className="text-xs px-2 py-0.5 rounded bg-navy-800 text-gray-400 font-mono border border-navy-700">
                {ipAddress}
              </span>
            )}
          </div>

          {/* Connection status */}
          <div className="mr-2">
            {connectionStatus === 'connected' && (
              <StatusIndicator status="online" label="متصل ومفعل" />
            )}
            {connectionStatus === 'connecting' && (
              <StatusIndicator status="pending" label="جاري الاتصال..." />
            )}
            {(connectionStatus === 'disconnected' || connectionStatus === 'error') && (
              <StatusIndicator status="offline" label="منقطع" />
            )}
          </div>
        </div>

        {/* Toolbar Action Buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={copySelection}
            title="نسخ النص المحدد"
            className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-navy-800 transition-colors"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleClear}
            title="مسح الشاشة"
            className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-navy-800 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleReconnect}
            title="إعادة الاتصال"
            className="p-1.5 text-gray-400 hover:text-cyber-cyan rounded hover:bg-navy-800 transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'تصغير الشاشة' : 'تكبير الشاشة'}
            className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-navy-800 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Error alert if disconnected */}
      {errorMessage && (
        <div className="bg-red-500/15 border-b border-red-500/30 px-4 py-2 flex items-center justify-between text-xs text-red-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={handleReconnect}
            className="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 font-medium text-white transition-colors"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Terminal Canvas Container (Strictly LTR) */}
      <div
        ref={terminalRef}
        className="flex-1 w-full bg-[#071426] p-3 overflow-hidden text-left"
        style={{ direction: 'ltr', textAlign: 'left' }}
      />
    </div>
  );
};
