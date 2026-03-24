import React from 'react';
import { useNavigate } from 'react-router-dom';
import { User, HeartHandshake, ArrowLeft, LogIn } from 'lucide-react';

function RoleSelect() {
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {
    // Go to login first with the selected role
    navigate('/login', { state: { role } });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-8 pb-6">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-base font-medium">Back</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 pb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-8">
          Select Your Role
        </h2>

        <div className="space-y-4">
          {/* Patient Card */}
          <button
            onClick={() => handleRoleSelect('patient')}
            className="card card-hover w-full p-6 text-left group"
          >
            <div className="flex items-center gap-4">
              <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-2xl group-hover:scale-105 transition-transform">
                <User className="w-8 h-8 text-gray-900 dark:text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Patient
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  I need assistance with communication
                </p>
              </div>
              <LogIn className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Guardian Card */}
          <button
            onClick={() => handleRoleSelect('guardian')}
            className="card card-hover w-full p-6 text-left group"
          >
            <div className="flex items-center gap-4">
              <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-2xl group-hover:scale-105 transition-transform">
                <HeartHandshake className="w-8 h-8 text-gray-900 dark:text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Guardian
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  I want to assist a patient remotely
                </p>
              </div>
              <LogIn className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-6 border-t border-gray-200 dark:border-gray-800">
        <p className="text-center text-sm text-gray-400 dark:text-gray-500">
          Choose the role that best describes you
        </p>
      </footer>
    </div>
  );
}

export default RoleSelect;
