
import React, { useState, useRef } from 'react';
import { AppStep, StoryState, Scene, Character } from './types';
import { analyzeStory, generateSceneImage } from './services/geminiService';

const PRESET_STYLES = [
  { id: 'Auto', label: 'Auto-detect', icon: '✨' },
  { id: 'Studio Ghibli', label: 'Ghibli Anime', icon: '🍃' },
  { id: 'Watercolor', label: 'Watercolor', icon: '🎨' },
  { id: 'Oil Painting', label: 'Oil Painting', icon: '🖼️' },
  { id: 'Comic Book', label: 'Comic Book', icon: '💥' },
  { id: '3D Pixar Style', label: '3D Animation', icon: '🧸' },
  { id: 'Pencil Color', label: 'Pencil Color', icon: '✏️' },
];

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.INPUT);
  const [inputText, setInputText] = useState('');
  const [instructions, setInstructions] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('Auto');
  const [loading, setLoading] = useState(false);
  const [story, setStory] = useState<StoryState | null>(null);
  
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const handleStartAnalysis = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    try {
      const result = await analyzeStory(inputText, selectedStyle, instructions);
      setStory(result);
      setStep(AppStep.ANALYZE);
    } catch (error) {
      console.error("Analysis failed", error);
      alert("Something went wrong analyzing the story. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualBreakdown = () => {
    const initialState: StoryState = {
      originalText: inputText,
      artStyle: selectedStyle !== 'Auto' ? selectedStyle : 'Cinematic Animation',
      characters: [],
      scenes: [
        {
          id: `scene-${Date.now()}`,
          text: '',
          imagePrompt: '',
          isGenerating: false
        }
      ]
    };
    setStory(initialState);
    setStep(AppStep.ANALYZE);
  };

  const updateScene = (index: number, updates: Partial<Scene>) => {
    if (!story) return;
    const newScenes = [...story.scenes];
    newScenes[index] = { ...newScenes[index], ...updates };
    setStory({ ...story, scenes: newScenes });
  };

  const moveScene = (index: number, direction: 'up' | 'down') => {
    if (!story) return;
    const newScenes = [...story.scenes];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (targetIndex < 0 || targetIndex >= newScenes.length) return;
    
    // Swap elements
    [newScenes[index], newScenes[targetIndex]] = [newScenes[targetIndex], newScenes[index]];
    setStory({ ...story, scenes: newScenes });
  };

  const handleFileChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateScene(index, { referenceImageUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const removeScene = (index: number) => {
    if (!story) return;
    if (story.scenes.length <= 1) return;
    const newScenes = story.scenes.filter((_, i) => i !== index);
    setStory({ ...story, scenes: newScenes });
  };

  const updateCharacter = (index: number, updates: Partial<Character>) => {
    if (!story) return;
    const newChars = [...story.characters];
    newChars[index] = { ...newChars[index], ...updates };
    setStory({ ...story, characters: newChars });
  };

  const addCharacter = () => {
    if (!story) return;
    setStory({
      ...story,
      characters: [...story.characters, { name: 'New Character', description: 'Brief visual description...' }]
    });
  };

  const removeCharacter = (index: number) => {
    if (!story) return;
    const newChars = story.characters.filter((_, i) => i !== index);
    setStory({ ...story, characters: newChars });
  };

  const handleGenerateImages = async () => {
    if (!story) return;
    setStep(AppStep.STORYBOARD);
    
    const updatedScenes = [...story.scenes];
    setStory({ ...story, scenes: updatedScenes.map(s => ({ ...s, isGenerating: true })) });

    for (let i = 0; i < updatedScenes.length; i++) {
      try {
        const imageUrl = await generateSceneImage(updatedScenes[i], story.artStyle, story.characters);
        setStory(prev => {
          if (!prev) return null;
          const newScenes = [...prev.scenes];
          newScenes[i] = { ...newScenes[i], imageUrl, isGenerating: false };
          return { ...prev, scenes: newScenes };
        });
      } catch (err) {
        console.error(`Failed to generate image for scene ${i}`, err);
        setStory(prev => {
          if (!prev) return null;
          const newScenes = [...prev.scenes];
          newScenes[i] = { ...newScenes[i], isGenerating: false };
          return { ...prev, scenes: newScenes };
        });
      }
    }
  };

  const handleRegenerateScene = async (index: number) => {
    if (!story) return;
    
    setStory(prev => {
      if (!prev) return null;
      const newScenes = [...prev.scenes];
      newScenes[index] = { ...newScenes[index], isGenerating: true };
      return { ...prev, scenes: newScenes };
    });

    try {
      const imageUrl = await generateSceneImage(story.scenes[index], story.artStyle, story.characters);
      setStory(prev => {
        if (!prev) return null;
        const newScenes = [...prev.scenes];
        newScenes[index] = { ...newScenes[index], imageUrl, isGenerating: false };
        return { ...prev, scenes: newScenes };
      });
    } catch (err) {
      console.error(`Failed to regenerate image for scene ${index}`, err);
      setStory(prev => {
        if (!prev) return null;
        const newScenes = [...prev.scenes];
        newScenes[index] = { ...newScenes[index], isGenerating: false };
        return { ...prev, scenes: newScenes };
      });
    }
  };

  const handleDownloadImage = (imageUrl: string, index: number) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `storyboard-panel-${index + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-green-50 text-slate-800 p-4 md:p-8 font-sans transition-colors duration-500">
      <header className="max-w-6xl mx-auto mb-12 text-center">
        <h1 className="text-4xl md:text-6xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 via-slate-500 to-emerald-400 mb-4 drop-shadow-sm">
          VisualStory
        </h1>
        <p className="text-slate-500 text-lg font-medium opacity-80 italic">Turn your narratives into consistent visual storyboards</p>
      </header>

      <main className="max-w-6xl mx-auto">
        {step === AppStep.INPUT && (
          <div className="glass-panel p-6 md:p-10 rounded-3xl max-w-3xl mx-auto shadow-2xl shadow-slate-200/50">
            <h2 className="text-2xl font-bold mb-6 text-emerald-900 flex items-center gap-2">
               <span className="p-2 bg-emerald-100 rounded-lg">📖</span> Tell Your Story
            </h2>
            <textarea
              className="w-full h-48 bg-white/90 border border-slate-200 rounded-2xl p-5 text-slate-800 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-200 outline-none transition-all placeholder-slate-400 text-lg mb-8"
              placeholder="Describe your story here... (e.g., A robot travels to a desert planet to find its lost creator...)"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />

            <div className="mb-8">
              <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="text-lg">🎬</span> Director's Notes
              </h3>
              <textarea
                className="w-full h-24 bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 focus:ring-4 focus:ring-emerald-100 outline-none transition-all placeholder-slate-300 text-sm mb-4"
                placeholder="Optional: Add specific instructions (e.g., 'Make it dark and moody', 'Use only pastel colors', 'Focus on character emotions'...)"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="mb-8">
              <h3 className="text-sm font-black text-emerald-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="text-lg">✨</span> Choose Visual Style
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {PRESET_STYLES.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                      selectedStyle === style.id
                        ? 'bg-slate-700 border-slate-700 text-white shadow-md scale-105'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="text-2xl mb-1">{style.icon}</span>
                    <span className="text-xs font-bold">{style.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <button
                onClick={handleStartAnalysis}
                disabled={loading || !inputText}
                className={`w-full py-5 rounded-2xl font-black text-xl transition-all ${
                  loading || !inputText
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-500/30 active:scale-[0.98]'
                }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Scripting...
                  </span>
                ) : 'AI Auto-Breakdown'}
              </button>
              
              <button
                onClick={handleManualBreakdown}
                disabled={loading}
                className="w-full py-4 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-black text-sm uppercase tracking-[0.2em] transition-all active:scale-[0.98]"
              >
                Manual Breakdown
              </button>
            </div>
            
            <p className="mt-4 text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest italic">
              AI Breakdown analyzes your text to suggest panels. Manual lets you start from scratch.
            </p>
          </div>
        )}

        {step === AppStep.ANALYZE && story && (
          <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="glass-panel p-6 rounded-2xl shadow-lg shadow-emerald-100/50">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-emerald-900">
                  <span className="text-slate-500">🎨</span> Artistic Style
                </h3>
                <input
                  className="w-full bg-white/90 border border-slate-200 rounded-xl p-3 text-slate-800 focus:ring-4 focus:ring-emerald-100 outline-none font-bold"
                  value={story.artStyle}
                  onChange={(e) => setStory({ ...story, artStyle: e.target.value })}
                />
                <p className="text-slate-500 text-xs mt-2 font-medium">Fine-tune the style keywords used for generation.</p>
              </div>

              <div className="glass-panel p-6 rounded-2xl shadow-lg shadow-emerald-100/50 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold flex items-center gap-2 text-emerald-900">
                    <span className="text-slate-500">👥</span> Characters (Continuity)
                  </h3>
                  <button 
                    onClick={addCharacter}
                    className="p-1 px-4 bg-emerald-100 text-emerald-700 rounded-full text-xs font-black hover:bg-emerald-200 transition-colors shadow-sm"
                  >
                    + ADD
                  </button>
                </div>
                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                  {story.characters.length === 0 && (
                    <div className="text-center py-8 text-slate-300 italic text-xs font-bold uppercase tracking-widest border-2 border-dashed border-slate-100 rounded-xl">
                      No characters defined yet
                    </div>
                  )}
                  {story.characters.map((char, idx) => (
                    <div key={idx} className="bg-white/60 p-4 rounded-xl border border-slate-200 shadow-sm relative group">
                      <button 
                        onClick={() => removeCharacter(idx)}
                        className="absolute top-2 right-2 text-slate-300 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                        title="Remove character"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                      <input 
                        className="w-full bg-transparent font-black text-emerald-800 outline-none mb-1 border-b border-transparent focus:border-emerald-200 text-sm"
                        value={char.name}
                        onChange={(e) => updateCharacter(idx, { name: e.target.value })}
                        placeholder="Character Name"
                      />
                      <textarea 
                        className="w-full bg-transparent text-xs text-slate-600 leading-tight outline-none resize-none border-b border-transparent focus:border-slate-100 font-medium"
                        rows={2}
                        value={char.description}
                        onChange={(e) => updateCharacter(idx, { description: e.target.value })}
                        placeholder="Visual description (e.g. 'Short red hair, blue coat')"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-2xl shadow-lg shadow-emerald-100/50">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2 text-emerald-900">
                  <span className="text-slate-500">🎬</span> Scene Breakdown & Visual Prompts
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-6">
                {story.scenes.map((scene, idx) => (
                  <div key={idx} className="flex flex-col md:flex-row gap-6 p-6 bg-white/70 rounded-2xl border border-slate-100 shadow-sm hover:border-emerald-200 transition-all relative group/panel">
                    <button 
                      onClick={() => removeScene(idx)}
                      className="absolute top-4 right-4 text-slate-300 hover:text-red-400 transition-colors opacity-0 group-hover/panel:opacity-100"
                      title="Remove panel"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                    
                    <div className="flex flex-col gap-4 w-full md:w-1/3">
                      <div className="flex items-center gap-2">
                        <div className="bg-emerald-600 text-white text-[10px] font-black px-4 py-2 rounded-full shadow-md text-center tracking-widest uppercase inline-block">Panel {idx + 1}</div>
                        <div className="flex gap-1">
                          <button 
                            onClick={() => moveScene(idx, 'up')}
                            disabled={idx === 0}
                            className={`p-1.5 rounded-full border transition-all ${idx === 0 ? 'bg-slate-50 text-slate-200 border-slate-100 cursor-not-allowed' : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 shadow-sm'}`}
                            title="Move Up"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 15l7-7 7 7" /></svg>
                          </button>
                          <button 
                            onClick={() => moveScene(idx, 'down')}
                            disabled={idx === story.scenes.length - 1}
                            className={`p-1.5 rounded-full border transition-all ${idx === story.scenes.length - 1 ? 'bg-slate-50 text-slate-200 border-slate-100 cursor-not-allowed' : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 shadow-sm'}`}
                            title="Move Down"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                          </button>
                        </div>
                      </div>
                      
                      <div className="relative aspect-video rounded-xl bg-slate-50 border-2 border-dashed border-slate-200 overflow-hidden flex flex-col items-center justify-center group/ref cursor-pointer hover:bg-emerald-50 transition-colors"
                        onClick={() => fileInputRefs.current[scene.id]?.click()}>
                        {scene.referenceImageUrl ? (
                          <>
                            <img src={scene.referenceImageUrl} alt="Ref" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/ref:opacity-100 flex items-center justify-center transition-opacity">
                              <span className="text-white text-[10px] font-bold uppercase tracking-widest">Change Image</span>
                            </div>
                          </>
                        ) : (
                          <div className="text-center p-4">
                            <span className="text-2xl mb-1 block">🖼️</span>
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Add Reference</span>
                          </div>
                        )}
                        <input 
                          type="file" 
                          className="hidden" 
                          ref={(el) => { fileInputRefs.current[scene.id] = el; }}
                          onChange={(e) => handleFileChange(idx, e)}
                          accept="image/*"
                        />
                      </div>
                      {scene.referenceImageUrl && (
                        <button 
                          onClick={(e) => { e.stopPropagation(); updateScene(idx, { referenceImageUrl: undefined }); }}
                          className="text-[10px] font-bold text-slate-400 hover:text-red-400 uppercase text-center"
                        >
                          Clear Reference
                        </button>
                      )}
                    </div>

                    <div className="flex-1 space-y-4">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Narrative Text</label>
                        <textarea
                          className="w-full bg-white border border-slate-100 rounded-xl p-3 text-slate-800 text-sm leading-relaxed focus:ring-2 focus:ring-emerald-100 outline-none resize-none font-medium"
                          rows={2}
                          value={scene.text}
                          onChange={(e) => updateScene(idx, { text: e.target.value })}
                          placeholder="What is happening in this part of the story?"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-emerald-500 uppercase tracking-widest block mb-1">Visual Prompt (AI Input)</label>
                        <textarea
                          className="w-full bg-emerald-50/20 border border-emerald-100 rounded-xl p-3 text-emerald-900 text-xs italic font-bold focus:ring-2 focus:ring-emerald-200 outline-none"
                          rows={2}
                          value={scene.imagePrompt}
                          onChange={(e) => updateScene(idx, { imagePrompt: e.target.value })}
                          placeholder="Describe the visual scene... (e.g. Wide shot of a lush forest with blue flowers, cinematic lighting)"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-4 sm:gap-6 pt-4">
              <button
                onClick={() => setStep(AppStep.INPUT)}
                className="px-10 py-4 rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-600 transition-all font-black shadow-md uppercase tracking-widest text-sm"
              >
                Reset
              </button>
              <button
                onClick={handleGenerateImages}
                className="px-16 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-xl shadow-emerald-500/20 transition-all active:scale-[0.98] uppercase tracking-widest text-sm"
              >
                Paint My Story
              </button>
            </div>
          </div>
        )}

        {step === AppStep.STORYBOARD && story && (
          <div className="space-y-12 animate-in slide-in-from-bottom-10 duration-700">
            <div className="flex flex-col md:flex-row justify-between items-center bg-white/90 p-5 rounded-2xl border border-slate-200 shadow-xl sticky top-4 z-10 backdrop-blur-md gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-50 rounded-full flex items-center justify-center text-xl shadow-inner border border-emerald-100">🖼️</div>
                <div>
                  <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Style Context</div>
                  <div className="text-slate-800 font-black">{story.artStyle}</div>
                </div>
              </div>
              <button
                onClick={() => setStep(AppStep.ANALYZE)}
                className="w-full md:w-auto px-6 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl font-black transition-all border-2 border-slate-200 uppercase tracking-widest"
              >
                Return to Editor
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {story.scenes.map((scene, idx) => (
                <div key={scene.id} className="glass-panel rounded-3xl overflow-hidden group flex flex-col h-full shadow-2xl shadow-slate-200/50 border-0 bg-white transition-all hover:-translate-y-1">
                  <div className="aspect-video bg-emerald-50 relative overflow-hidden cursor-pointer" onClick={() => scene.imageUrl && handleDownloadImage(scene.imageUrl, idx)}>
                    {scene.imageUrl ? (
                      <>
                        <img
                          src={scene.imageUrl}
                          alt={`Scene ${idx + 1}`}
                          className={`w-full h-full object-cover transition-all duration-1000 group-hover:scale-105 ${scene.isGenerating ? 'opacity-50 blur-sm' : ''}`}
                        />
                        {!scene.isGenerating && (
                          <div className="absolute inset-0 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 backdrop-blur-[2px]">
                            <div className="bg-white/90 p-3 rounded-full shadow-xl text-emerald-600 hover:scale-110 transition-all">
                              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                            </div>
                          </div>
                        )}
                      </>
                    ) : null}
                    
                    {!scene.imageUrl || scene.isGenerating ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-white/20 to-emerald-50/20 backdrop-blur-[2px]">
                        {scene.isGenerating ? (
                          <>
                            <div className="relative w-16 h-16 mb-6">
                              <div className="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
                              <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                            <p className="text-emerald-700 font-black tracking-widest animate-pulse uppercase text-[10px]">Visualizing Panel {idx + 1}...</p>
                          </>
                        ) : (
                          <span className="text-slate-300 font-black italic uppercase tracking-widest text-xs">Waiting for data...</span>
                        )}
                      </div>
                    ) : null}
                    
                    <div className="absolute top-5 left-5 bg-slate-800 text-white text-[10px] font-black px-4 py-1.5 rounded-full shadow-lg tracking-widest uppercase">
                      Panel {idx + 1}
                    </div>

                    {scene.referenceImageUrl && (
                      <div className="absolute top-5 right-5 w-16 h-10 border-2 border-white rounded-lg overflow-hidden shadow-lg group/refitem">
                        <img src={scene.referenceImageUrl} className="w-full h-full object-cover" alt="Ref" />
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover/refitem:opacity-100 transition-opacity">
                          <span className="text-[6px] text-white font-bold uppercase tracking-widest">Ref</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="p-6 flex-1 flex flex-col bg-white">
                    <p className="text-slate-800 text-sm leading-relaxed mb-6 font-medium">
                      {scene.text || <span className="text-slate-300 italic">No narrative text</span>}
                    </p>
                    
                    <div className="mt-auto space-y-4">
                      <div className="w-full">
                        <button 
                          onClick={() => handleRegenerateScene(idx)}
                          disabled={scene.isGenerating}
                          className="w-full py-3 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-200 text-white text-[10px] font-black uppercase tracking-widest rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                        >
                          <svg className={`w-4 h-4 ${scene.isGenerating ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                          {scene.isGenerating ? 'Wait...' : 'Regenerate Image'}
                        </button>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                        <div className="flex gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-slate-300 animate-pulse delay-75"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-200 animate-pulse delay-150"></div>
                        </div>
                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Story Panel</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center pt-12">
              <button
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setStep(AppStep.INPUT);
                }}
                className="bg-white px-10 py-5 rounded-full border-2 border-slate-200 text-slate-600 hover:text-emerald-600 hover:border-emerald-200 transition-all flex items-center gap-4 mx-auto font-black uppercase tracking-[0.2em] shadow-xl hover:shadow-2xl active:scale-95"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M11 15l-3-3m0 0l3-3m-3 3h8M3 12a9 9 0 1118 0 9 9 0 01-18 0z" />
                </svg>
                Write New Story
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-6xl mx-auto mt-24 pb-12 text-center text-slate-400 text-[10px] font-black uppercase tracking-[0.3em] border-t border-slate-200 pt-12">
        Powered by Gemini Intelligence • Narrative Vision v2.5 • <span className="text-emerald-500">VisualStory</span>
      </footer>
    </div>
  );
};

export default App;
