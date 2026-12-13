// @ts-ignore
import GuacamoleModule from './guacamole-common.js';
import type { Guacamole as GuacamoleTypes } from './index.d';

export const Guacamole = (window as any).Guacamole || GuacamoleModule;
export default Guacamole as typeof GuacamoleTypes;
