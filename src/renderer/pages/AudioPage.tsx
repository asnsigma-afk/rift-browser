import { AudioMixer } from '../audio/AudioMixer';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { PageHeader } from '../components/ui';

export function AudioPage() {
  const { state } = useRift();
  return (
    <SettingsLayout route="rift://settings/audio">
      <PageHeader
        icon="wave"
        title="Ambient audio"
        subtitle="Focus soundscapes made entirely on your PC with Web Audio. No files are downloaded and no sound is streamed."
      />
      <AudioMixer state={state} variant="full" />
    </SettingsLayout>
  );
}
