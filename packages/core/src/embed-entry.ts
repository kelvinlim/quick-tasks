import { embeddedFields } from "./serialize";

const api = { embeddedFields };
(window as unknown as { QuickTasksEmbed: typeof api }).QuickTasksEmbed = api;
export default api;
