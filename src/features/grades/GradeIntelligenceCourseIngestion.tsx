// Grade Intelligence Course Ingestion - Wave 2
// Allows students to upload/paste course outlines and extract assessment structure

import React, { useState, useRef } from 'react';
import { Upload, FileText, Lightbulb, CheckCircle, AlertCircle, Loader } from 'lucide-react';

interface CourseIngestRequest {
  user_id: string;
  module_name: string;
  text: string;
  semester?: string;
  credits?: number;
  lecturer_name?: string;
  target_grade?: number;
}

interface CourseIngestResult {
  course_id: string;
  assessments_created: number;
  parsed_items: number;
}

interface GradeIntelligenceCourseIngestionProps {
  userId: string;
  onCourseCreated?: (courseId: string, result: CourseIngestResult) => void;
  apiBaseUrl?: string;
}

export const GradeIntelligenceCourseIngestion: React.FC<GradeIntelligenceCourseIngestionProps> = ({
  userId,
  onCourseCreated,
  apiBaseUrl = '/api'
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'method' | 'input' | 'confirm' | 'complete'>('method');
  const [inputMethod, setInputMethod] = useState<'text' | 'file'>('text');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [moduleName, setModuleName] = useState('');
  const [courseText, setCourseText] = useState('');
  const [semester, setSemester] = useState('');
  const [credits, setCredits] = useState('3');
  const [lecturerName, setLecturerName] = useState('');
  const [targetGrade, setTargetGrade] = useState('70');

  // Result state
  const [result, setResult] = useState<CourseIngestResult | null>(null);

  const handleFileUpload = async (file: File) => {
    try {
      const text = await file.text();
      setCourseText(text);
      setInputMethod('file');
      setStep('input');
    } catch (err) {
      setError('Failed to read file. Please try again.');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleTextPaste = () => {
    setInputMethod('text');
    setStep('input');
  };

  const handleSubmit = async () => {
    if (!moduleName.trim() || !courseText.trim()) {
      setError('Please provide a course name and outline text');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload: CourseIngestRequest = {
        user_id: userId,
        module_name: moduleName,
        text: courseText,
        semester: semester || undefined,
        credits: credits ? parseInt(credits, 10) : undefined,
        lecturer_name: lecturerName || undefined,
        target_grade: targetGrade ? parseFloat(targetGrade) : undefined
      };

      const response = await fetch(`${apiBaseUrl}/grades/courses/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Failed to ingest course');
      }

      const data: CourseIngestResult = await response.json();
      setResult(data);
      setStep('complete');

      if (onCourseCreated) {
        onCourseCreated(data.course_id, data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setModuleName('');
    setCourseText('');
    setSemester('');
    setCredits('3');
    setLecturerName('');
    setTargetGrade('70');
    setError(null);
    setResult(null);
    setStep('method');
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-lg shadow">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Import Course Outline</h1>
        <p className="text-gray-600 mt-2">
          Add your course and let us extract assessments, weights, and dates automatically.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="flex gap-2 mb-8">
        {['method', 'input', 'confirm', 'complete'].map((s, idx) => (
          <div key={s} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                step === s
                  ? 'bg-blue-600 text-white'
                  : ['input', 'confirm', 'complete'].includes(step) && ['input', 'confirm', 'complete'].includes(s)
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-300 text-gray-600'
              }`}
            >
              {['input', 'confirm', 'complete'].includes(step) && ['method', 'input'].includes(s) ? '✓' : idx + 1}
            </div>
            {idx < 3 && <div className="w-4 h-0.5 bg-gray-300"></div>}
          </div>
        ))}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Step 1: Choose Input Method */}
      {step === 'method' && (
        <div className="space-y-4">
          <button
            onClick={handleTextPaste}
            className="w-full p-6 border-2 border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition text-left"
          >
            <div className="flex items-center gap-4">
              <FileText className="w-8 h-8 text-blue-600" />
              <div>
                <p className="font-semibold text-gray-900">Paste Course Outline</p>
                <p className="text-sm text-gray-600">Paste your syllabus or course outline as plain text</p>
              </div>
            </div>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full p-6 border-2 border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition text-left"
          >
            <div className="flex items-center gap-4">
              <Upload className="w-8 h-8 text-green-600" />
              <div>
                <p className="font-semibold text-gray-900">Upload File</p>
                <p className="text-sm text-gray-600">Upload PDF, text, or image of your course outline</p>
              </div>
            </div>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex gap-2">
            <Lightbulb className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <p className="text-sm text-blue-700">
              <strong>Tip:</strong> Include assessment names, weights (%), and due dates for best results.
            </p>
          </div>
        </div>
      )}

      {/* Step 2: Input Course Details */}
      {step === 'input' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Course Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={moduleName}
              onChange={(e) => setModuleName(e.target.value)}
              placeholder="e.g. Introduction to Calculus"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Lecturer (Optional)</label>
              <input
                type="text"
                value={lecturerName}
                onChange={(e) => setLecturerName(e.target.value)}
                placeholder="Dr. Smith"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Semester (Optional)</label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="Spring 2026"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Credits (Optional)</label>
              <input
                type="number"
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                placeholder="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Target Grade % (Optional)</label>
              <input
                type="number"
                value={targetGrade}
                onChange={(e) => setTargetGrade(e.target.value)}
                placeholder="70"
                min="0"
                max="100"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Course Outline / Syllabus <span className="text-red-600">*</span>
            </label>
            <textarea
              value={courseText}
              onChange={(e) => setCourseText(e.target.value)}
              placeholder="Paste your course outline here. Include assessment names, weights, and due dates..."
              rows={12}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep('method')}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
            >
              Back
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : (
                'Submit'
              )}
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Completion */}
      {step === 'complete' && result && (
        <div className="space-y-6 text-center">
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-gray-900">Course Added Successfully!</h2>
            <p className="text-gray-600 mt-2">
              Your course outline has been processed and stored.
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
            <p className="text-sm text-gray-700">
              <strong>Course ID:</strong> <code className="bg-white px-2 py-1 rounded text-xs">{result.course_id}</code>
            </p>
            <p className="text-sm text-gray-700 mt-2">
              <strong>Assessments Created:</strong> {result.assessments_created}
            </p>
          </div>

          <p className="text-sm text-gray-600">
            You can now start recording grades and track your academic performance in real-time.
          </p>

          <div className="flex gap-3">
            <button
              onClick={handleReset}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
            >
              Add Another Course
            </button>
            <button
              onClick={() => {
                if (onCourseCreated) {
                  onCourseCreated(result.course_id, result);
                }
              }}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              View Course Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GradeIntelligenceCourseIngestion;
