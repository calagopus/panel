import { EventEmitter } from 'events';

export default class WebSocketAdapter extends EventEmitter {
  static readonly OPEN = 1;

  private readonly socket: WebSocket;

  constructor(url: string) {
    super();

    this.socket = new WebSocket(url);
    this.socket.binaryType = 'arraybuffer';
    this.socket.onopen = () => this.emit('open');
    this.socket.onmessage = ({ data }) => this.emit('message', data, typeof data !== 'string');
    this.socket.onclose = ({ code, reason }) => this.emit('close', code, reason);
    this.socket.onerror = () => this.emit('error', new Error('The connection to the node failed.'));
  }

  get readyState(): number {
    return this.socket.readyState;
  }

  send(data: string | Uint8Array<ArrayBuffer>): void {
    this.socket.send(data);
  }

  close(code?: number, reason?: string): void {
    this.socket.close(code, reason);
  }
}
