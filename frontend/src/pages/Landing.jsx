import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, Globe, Users, ArrowRight } from 'lucide-react';

function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-12 pb-8">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
          NearSpeak
        </h1>
        <p className="mt-2 text-lg text-gray-500 dark:text-gray-400 leading-relaxed">
          Breaking communication barriers for everyone
        </p>
      </header>

      {/* Hero Section */}
      <main className="flex-1 px-6 pb-8">
        <div className="space-y-6">
          {/* Feature Cards */}
          <div className="card p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Mic className="w-6 h-6 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Speech to Text
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Convert your speech to text in real-time
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Globe className="w-6 h-6 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Multi-language
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Support for multiple languages and dialects
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Users className="w-6 h-6 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Guardian Mode
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Allow guardians to assist remotely
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Button */}
        <div className="mt-10">
          <button
            onClick={() => navigate('/role-select')}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <span>Get Started</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-6 border-t border-gray-200 dark:border-gray-800">
        <p className="text-center text-sm text-gray-400 dark:text-gray-500">
          Built for accessibility • NearSpeak 2024
        </p>
      </footer>
    </div>
  );
}

export default Landing;
