
export interface Character {
  name: string;
  description: string;
}

export interface Scene {
  id: string;
  text: string;
  imagePrompt: string;
  imageUrl?: string;
  referenceImageUrl?: string;
  isGenerating?: boolean;
}

export interface StoryState {
  originalText: string;
  artStyle: string;
  characters: Character[];
  scenes: Scene[];
}

export enum AppStep {
  INPUT = 'INPUT',
  ANALYZE = 'ANALYZE',
  STORYBOARD = 'STORYBOARD'
}
