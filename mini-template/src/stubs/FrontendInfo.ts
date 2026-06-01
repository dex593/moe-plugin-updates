import type { IFrontendInfo, IFrontendModule } from '../../../web/src/frontend/IFrontend';

const NoopFrontend: IFrontendModule = {
    async Render(): Promise<void> {
        // Moe Mini owns its own UI and only needs engine defaults.
    },
};

export const Info: IFrontendInfo = {
    ID: 'classic',
    Label: 'Frontend_Classic_Label',
    Description: 'Frontend_Classic_Description',
    Screenshots: [],
    LoadModule: async () => NoopFrontend,
};
