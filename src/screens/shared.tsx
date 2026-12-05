import { ScrollView, View } from 'react-native';
import type { Build, Character, Dataset, Perk } from '../core/types';
import type { Settings } from '../core/store';
import { Chip } from '../ui/components';

export interface AppState {
  ds: Dataset;
  setDs: (d: Dataset) => void;
  myBuilds: Build[];
  setMyBuilds: (b: Build[]) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  perkMap: Map<string, Perk>;
}

export function KillerPicker({ killers, value, onChange, allowAny = true }: { killers: Character[]; value: string; onChange: (id: string) => void; allowAny?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8, flexGrow: 0 }}>
      <View style={{ flexDirection: 'row' }}>
        {allowAny && <Chip label="Любой" active={value === 'any'} onPress={() => onChange('any')} />}
        {killers.map((k) => (
          <Chip key={k.id} label={k.ru ?? k.name.replace(/^The /, '')} active={value === k.id} onPress={() => onChange(k.id)} />
        ))}
      </View>
    </ScrollView>
  );
}
