import {Node, sys} from 'cc';
import type {PageView, UIService} from '../../framework/cocos/UIService';
import {EnergyBank} from './Energy';

export const sharedEnergy = new EnergyBank(sys.localStorage);
let active: {node: Node; id: string} | undefined;

export function settleCollectionRound(node: Node, won: boolean): void {
    if (active?.node !== node) return;
    if (won) {
        sharedEnergy.end(active.id, 'won');
        active = undefined;
    } else sharedEnergy.fail(active.id);
}

export function registerCollectionRound(ui: UIService, route: string, selector: string, create: () => Promise<PageView>): void {
    ui.register(route, async () => {
        const view = await create();
        return {
            node: view.node,
            activate: () => {
                if (active) {
                    sharedEnergy.end(active.id, 'quit');
                    active = undefined;
                }
                try {
                    active = {node: view.node, id: sharedEnergy.begin()};
                } catch (error) {
                    ui.notify(error instanceof Error ? error.message : String(error));
                    void ui.go(selector).catch(e => ui.notify(String(e)));
                    return false;
                }
            },
            dispose: () => {
                try {
                    if (active?.node === view.node) {
                        sharedEnergy.end(active.id, 'quit');
                        active = undefined;
                    }
                } finally { view.dispose?.(); }
            }
        };
    });
}
