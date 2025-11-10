import React, { useState, useCallback, useEffect } from 'react';
import { analyzeImageWithGemini } from './services/geminiService';
import { analyzeImageWithGPT } from './services/openAiService';
import type { AnalysisResult } from './types';
import ImageUploader from './components/ImageUploader';
import ResultsDisplay from './components/ResultsDisplay';
import Loader from './components/Loader';

type Provider = 'gemini' | 'gpt';

const PROVIDER_STORAGE_KEY = 'ai-provider';
const API_KEY_STORAGE_KEYS: Record<Provider, string> = {
  gemini: 'gemini-api-key',
  gpt: 'gpt-api-key',
};

const App: React.FC = () => {
  const [apiKey, setApiKey] = useState<string>('');
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [provider, setProvider] = useState<Provider>('gemini');

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const storedProvider = (localStorage.getItem(PROVIDER_STORAGE_KEY) as Provider | null) ?? 'gemini';
    setProvider(storedProvider);
    const storedApiKey = localStorage.getItem(API_KEY_STORAGE_KEYS[storedProvider]);
    if (storedApiKey) {
      setApiKey(storedApiKey);
      setApiKeyInput(storedApiKey);
    }
  }, []);

  useEffect(() => {
    const storedApiKey = localStorage.getItem(API_KEY_STORAGE_KEYS[provider]);
    setApiKey(storedApiKey ?? '');
    setApiKeyInput(storedApiKey ?? '');
  }, [provider]);

  const handleApiKeySave = () => {
    if (apiKeyInput.trim()) {
      localStorage.setItem(API_KEY_STORAGE_KEYS[provider], apiKeyInput.trim());
      setApiKey(apiKeyInput.trim());
    }
  };

  const handleApiKeyClear = () => {
    localStorage.removeItem(API_KEY_STORAGE_KEYS[provider]);
    setApiKey('');
    setApiKeyInput('');
  };

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
    localStorage.setItem(PROVIDER_STORAGE_KEY, newProvider);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleImageSelect = useCallback((file: File) => {
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setAnalysisResult(null);
    setError(null);
  }, []);

  const handleRemoveImage = useCallback(() => {
    setImageFile(null);
    setImagePreview(null);
    setAnalysisResult(null);
  }, []);

  const handleGenerate = async () => {
    if (!imageFile || !apiKey) return;

    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);

    try {
      const base64Image = await fileToBase64(imageFile);
      const analyzer = provider === 'gpt' ? analyzeImageWithGPT : analyzeImageWithGemini;
      const result = await analyzer(apiKey, base64Image, imageFile.type);
      setAnalysisResult(result);
    } catch (err) {
      if (err instanceof Error && err.message.includes("Your API key is not valid")) {
        setError(err.message);
        handleApiKeyClear(); // Clear the invalid key
      } else {
        setError(err instanceof Error ? err.message : 'An unknown error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const ResultContent: React.FC = () => {
    if (isLoading) {
      return <Loader />;
    }
    if (error) {
      return (
        <div className="bg-red-900/50 border border-red-700 text-red-200 px-4 py-3 rounded-lg" role="alert">
          <strong className="font-bold">Error: </strong>
          <span className="block sm:inline">{error}</span>
        </div>
      );
    }
    if (analysisResult) {
      return <ResultsDisplay result={analysisResult} />;
    }
    return (
        <div className="text-center text-gray-500">
            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="mt-2">Results will appear here once you upload an image and start the analysis.</p>
        </div>
    );
  };

  if (!apiKey) {
    return (
      <div className="min-h-screen bg-gray-900 text-gray-200 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-gray-800 p-8 rounded-xl shadow-2xl border border-gray-700">
          <h1 className="text-2xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-300 mb-2">
            Enter Your AI API Key
          </h1>
          <p className="text-center text-gray-400 mb-6">
            Choose your preferred AI provider and enter the corresponding API key to use this application.
          </p>
          <div className="space-y-4 mb-4">
            <div>
              <label htmlFor="provider" className="block text-sm font-medium text-gray-300 mb-1">
                AI Provider
              </label>
              <select
                id="provider"
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value as Provider)}
                className="w-full bg-gray-900 border border-gray-600 text-gray-200 rounded-lg p-2.5 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="gemini">Gemini</option>
                <option value="gpt">GPT (OpenAI)</option>
              </select>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label htmlFor="api-key" className="block text-sm font-medium text-gray-300 mb-1">
                API Key
              </label>
              <input
                id="api-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApiKeySave()}
                className="w-full bg-gray-900 border border-gray-600 text-gray-200 rounded-lg p-2.5 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter your API key"
              />
            </div>
            <button
              onClick={handleApiKeySave}
              disabled={!apiKeyInput.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-lg transition-colors"
            >
              Save and Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans p-4 sm:p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-10 relative">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-300">
            Korean Table Q&A Generator
          </h1>
          <p className="mt-4 text-lg text-gray-400">
            Upload an image of a table to extract text and generate questions with AI.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 text-sm text-gray-300">
            <span>AI Provider</span>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as Provider)}
              className="bg-gray-900 border border-gray-600 text-gray-200 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="gemini">Gemini</option>
              <option value="gpt">GPT (OpenAI)</option>
            </select>
          </div>
          <button
            onClick={handleApiKeyClear}
            className="absolute top-0 right-0 text-sm text-gray-400 hover:text-white hover:underline transition-colors"
          >
            Change API Key
          </button>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700 flex flex-col items-center">
            <h2 className="text-2xl font-bold text-teal-300 mb-6 self-start">1. Upload Image</h2>
            {imagePreview ? (
              <div className="w-full text-center">
                <img src={imagePreview} alt="Selected preview" className="max-h-80 w-auto mx-auto rounded-lg mb-4 border-2 border-gray-600" />
                <button onClick={handleRemoveImage} className="text-sm text-red-400 hover:underline">
                  Remove Image
                </button>
              </div>
            ) : (
              <ImageUploader onImageSelect={handleImageSelect} disabled={isLoading} />
            )}
            <button
              onClick={handleGenerate}
              disabled={!imageFile || isLoading}
              className="mt-8 w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 text-lg flex items-center justify-center space-x-2 shadow-lg"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Analyzing...</span>
                </>
              ) : (
                <span>Generate Q&A</span>
              )}
            </button>
          </div>

          <div className="bg-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700 min-h-[400px] flex flex-col">
             <h2 className="text-2xl font-bold text-teal-300 mb-6">2. View Results</h2>
             <div className="flex-grow flex items-center justify-center">
                <ResultContent />
             </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
