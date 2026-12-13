// Type definitions for Apache Guacamole 1.6.0 (guacamole-common-js)
// Sourced from third_party/guacamole/guacamole-client/guacamole-common-js

export namespace Guacamole {
  export class Status {
    static Code: {
      SUCCESS: number;
      UNSUPPORTED: number;
      SERVER_ERROR: number;
      SERVER_BUSY: number;
      UPSTREAM_TIMEOUT: number;
      UPSTREAM_ERROR: number;
      RESOURCE_NOT_FOUND: number;
      RESOURCE_CONFLICT: number;
      RESOURCE_CLOSED: number;
      UPSTREAM_NOT_FOUND: number;
      UPSTREAM_UNAVAILABLE: number;
      SESSION_CONFLICT: number;
      SESSION_TIMEOUT: number;
      SESSION_CLOSED: number;
      CLIENT_BAD_REQUEST: number;
      CLIENT_UNAUTHORIZED: number;
      CLIENT_FORBIDDEN: number;
      CLIENT_TIMEOUT: number;
      CLIENT_OVERRUN: number;
      CLIENT_BAD_TYPE: number;
      CLIENT_TOO_MANY: number;
      fromWebSocketCode(code: number): number;
    };
    code: number;
    message?: string;
    constructor(code: number, message?: string);
    isError(): boolean;
  }

  export abstract class Tunnel {
    static State: {
      CONNECTING: number;
      OPEN: number;
      UNSTABLE: number;
      CLOSED: number;
    };
    state: number;
    uuid: string | null;
    onerror?: (status: Status) => void;
    onstatechange?: (state: number) => void;
    oninstruction?: (opcode: string, args: string[]) => void;
    connect(data?: string): void;
    disconnect(): void;
    sendMessage(...elements: any[]): void;
    isConnected(): boolean;
  }

  export class WebSocketTunnel extends Tunnel {
    constructor(tunnelURL: string);
  }

  export class Display {
    getElement(): HTMLElement;
    getWidth(): number;
    getHeight(): number;
    scale(scale: number): void;
    getScale(): number;
    flatten(): HTMLCanvasElement;
  }

  export class Client {
    static State: {
      IDLE: number;
      CONNECTING: number;
      WAITING: number;
      CONNECTED: number;
      DISCONNECTING: number;
      DISCONNECTED: number;
    };
    state: number;
    onerror?: (status: Status) => void;
    onstatechange?: (state: number) => void;
    onname?: (name: string) => void;
    onsync?: (timestamp: number) => void;
    constructor(tunnel: Tunnel);
    connect(data?: string): void;
    disconnect(): void;
    getDisplay(): Display;
    sendMouseState(mouseState: Mouse.State): void;
    sendKeyEvent(pressed: number, keysym: number): void;
    sendSize(width: number, height: number): void;
    setClipboard(data: string): void;
  }

  export namespace Mouse {
    export class State {
      x: number;
      y: number;
      left: boolean;
      middle: boolean;
      right: boolean;
      up: boolean;
      down: boolean;
      constructor(
        x: number,
        y: number,
        left: boolean,
        middle: boolean,
        right: boolean,
        up: boolean,
        down: boolean
      );
    }

    export class Touchpad {
      constructor(element: HTMLElement);
    }
  }

  export class Mouse {
    currentState: Mouse.State;
    onmousedown?: (state: Mouse.State) => void;
    onmouseup?: (state: Mouse.State) => void;
    onmousemove?: (state: Mouse.State) => void;
    onmouseout?: () => void;
    constructor(element: HTMLElement);
  }

  export class Keyboard {
    onkeydown?: (keysym: number) => boolean | void;
    onkeyup?: (keysym: number) => void;
    reset(): void;
    constructor(element: HTMLElement | Document);
  }
}

export default Guacamole;
