import { createContext, useContext } from 'react';
import type { Perk } from '../core/types';

/** Открыть редактор перка из любого места (карточка перка, сборка, советник). */
export const PerkEditContext = createContext<((perk: Perk) => void) | null>(null);
export const usePerkEdit = () => useContext(PerkEditContext);
