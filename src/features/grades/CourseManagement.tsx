// Wave 2: Course Management - Add/Edit Course Component
// Allows students to create courses and manually input assessment structure

import React, { useState } from 'react';
import { X, Plus, Upload, FileText } from 'lucide-react';
import { CreateCourseRequest, CreateAssessmentRequest } from '@/types/grade';
import { apiPost, apiRequest } from '@/lib/api';

interface CourseManagementProps {
  userId: string;
  onCourseCreated?: (courseId: string) => void;
  onClose?: () => void;
}

export const CourseManagement: React.FC<CourseManagementProps> = ({ userId, onCourseCreated, onClose }) => {
  const [step, setStep] = useState<'method' | 'course' | 'assessments'>('method');
  const [inputMethod, setInputMethod] = useState<'manual' | 'upload'>('manual');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Course form state
  const [courseForm, setCourseForm] = useState<CreateCourseRequest>({
    name: '',
    code: '',
    lecturerName: '',
    semester: 'Spring',
    year: new Date().getFullYear(),
    credits: 3,
    targetGrade: 'B',
    notes: ''
  });

  // Assessments form state
  const [assessments, setAssessments] = useState<CreateAssessmentRequest[]>([
    { name: '', assessmentType: 'exam', weight: 0, dueDate: undefined, totalMarks: 100 }
  ]);

  const [courseId, setCourseId] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const fileToBase64 = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read file'));
        return;
      }
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

  // Step 1: Choose input method
  const handleSelectMethod = (method: 'manual' | 'upload') => {
    setInputMethod(method);
    setStep(method === 'manual' ? 'course' : 'upload');
  };

  // Step 2: Create course
  const handleCreateCourse = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiPost<{ id: string }>('courses', courseForm);
      if (!response.success || !response.data?.id) throw new Error(response.error || 'Failed to create course');

      setCourseId(response.data.id);
      setStep('assessments');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creating course');
    } finally {
      setLoading(false);
    }
  };

  // Add assessment row
  const handleAddAssessment = () => {
    setAssessments([
      ...assessments,
      { name: '', assessmentType: 'assignment', weight: 0, dueDate: undefined, totalMarks: 100 }
    ]);
  };

  // Update assessment
  const handleUpdateAssessment = (index: number, field: string, value: any) => {
    const updated = [...assessments];
    updated[index] = { ...updated[index], [field]: value };
    setAssessments(updated);
  };

  // Remove assessment
  const handleRemoveAssessment = (index: number) => {
    setAssessments(assessments.filter((_, i) => i !== index));
  };

  // Validate total weight = 100
  const totalWeight = assessments.reduce((sum, a) => sum + (a.weight || 0), 0);
  const isWeightValid = totalWeight === 100;

  // Save assessments
  const handleSaveAssessments = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!isWeightValid) {
        setError(`Total weight must equal 100% (currently ${totalWeight}%)`);
        return;
      }

      if (!courseId) {
        setError('Course not found');
        return;
      }

      // Save each assessment
      for (const assessment of assessments) {
        const response = await apiPost(`courses/${courseId}/assessments`, assessment);
        if (!response.success) throw new Error(response.error || `Failed to create assessment: ${assessment.name}`);
      }

      if (uploadedFile) {
        const contentBase64 = await fileToBase64(uploadedFile);
        const uploadResponse = await apiPost(`courses/${courseId}/files`, {
          fileName: uploadedFile.name,
          contentBase64
        });
        if (!uploadResponse.success) {
          throw new Error(uploadResponse.error || 'Failed to upload course file');
        }
      }

      if (onCourseCreated) {
        onCourseCreated(courseId);
      }

      // Reset form
      setCourseForm({
        name: '',
        code: '',
        lecturerName: '',
        semester: 'Spring',
        year: new Date().getFullYear(),
        credits: 3,
        targetGrade: 'B',
        notes: ''
      });
      setAssessments([{ name: '', assessmentType: 'exam', weight: 0, dueDate: undefined, totalMarks: 100 }]);
      setCourseId(null);
      setStep('method');

      if (onClose) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error saving assessments');
    } finally {
      setLoading(false);
    }
  };

  // Handle file upload
  const handleFileUpload = async (file: File) => {
    try {
      setLoading(true);
      setError(null);
      setUploadedFile(file);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('courseId', courseId || '');

      const response = await apiRequest<{ parsed?: any; message?: string }>('courses/upload-outline', {
        method: 'POST',
        headers: { 'x-user-id': userId },
        body: formData
      });

      if (!response.success) throw new Error(response.error || 'Failed to upload file');
      
      // Pre-fill course form from parsed data
      if (response.data?.parsed) {
        setCourseForm({
          ...courseForm,
          name: response.data.parsed.courseName,
          code: response.data.parsed.courseCode,
          lecturerName: response.data.parsed.lecturer,
          semester: response.data.parsed.semester,
          year: response.data.parsed.year,
          credits: response.data.parsed.credits,
          targetGrade: response.data.parsed.targetGrade
        });

        // Pre-fill assessments
        if (response.data.parsed.assessments) {
          setAssessments(response.data.parsed.assessments);
        }
      }

      setStep('course');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error uploading file');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-screen overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900">Add New Course</h2>
          {onClose && (
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
              <X className="w-6 h-6" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
              {error}
            </div>
          )}

          {step === 'method' && (
            <div className="space-y-4">
              <p className="text-gray-600 mb-6">How would you like to add this course?</p>
              <button
                onClick={() => handleSelectMethod('manual')}
                className="w-full p-6 border-2 border-blue-200 rounded-lg hover:bg-blue-50 transition-colors text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Plus className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Manual Input</h3>
                    <p className="text-sm text-gray-600">Enter course details and assessments manually</p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleSelectMethod('upload')}
                className="w-full p-6 border-2 border-green-200 rounded-lg hover:bg-green-50 transition-colors text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                    <Upload className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Upload Course Outline</h3>
                    <p className="text-sm text-gray-600">Upload PDF, image, or text file (AI-parsed)</p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {step === 'upload' && !courseId && (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.txt,.doc,.docx"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                  id="outline-upload"
                />
                <label htmlFor="outline-upload" className="cursor-pointer">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">Upload course outline</p>
                  <p className="text-sm text-gray-600">PDF, image, or text file</p>
                </label>
              </div>
            </div>
          )}

          {step === 'course' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Name *</label>
                  <input
                    type="text"
                    value={courseForm.name}
                    onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Introduction to Biology"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Code</label>
                  <input
                    type="text"
                    value={courseForm.code}
                    onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., BIO101"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Lecturer Name</label>
                  <input
                    type="text"
                    value={courseForm.lecturerName}
                    onChange={(e) => setCourseForm({ ...courseForm, lecturerName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Dr. Smith"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
                  <select
                    value={courseForm.semester}
                    onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option>Spring</option>
                    <option>Fall</option>
                    <option>Summer</option>
                    <option>Winter</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                  <input
                    type="number"
                    value={courseForm.year}
                    onChange={(e) => setCourseForm({ ...courseForm, year: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Target Grade</label>
                  <select
                    value={courseForm.targetGrade}
                    onChange={(e) => setCourseForm({ ...courseForm, targetGrade: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option>A+</option>
                    <option>A</option>
                    <option>B+</option>
                    <option>B</option>
                    <option>C+</option>
                    <option>C</option>
                    <option>D</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={courseForm.notes}
                  onChange={(e) => setCourseForm({ ...courseForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Any additional notes about the course..."
                />
              </div>

              <button
                onClick={handleCreateCourse}
                disabled={!courseForm.name || loading}
                className="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600 disabled:bg-gray-400 transition-colors font-medium"
              >
                {loading ? 'Creating...' : 'Next: Add Assessments'}
              </button>
            </div>
          )}

          {step === 'assessments' && courseId && (
            <div className="space-y-4">
              <p className="text-gray-600 mb-4">Add assessment items for this course. Total weight must equal 100%.</p>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {assessments.map((assessment, index) => (
                  <div key={index} className="border border-gray-300 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Assessment name (e.g., Midterm Exam)"
                        value={assessment.name}
                        onChange={(e) => handleUpdateAssessment(index, 'name', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <select
                        value={assessment.assessmentType}
                        onChange={(e) => handleUpdateAssessment(index, 'assessmentType', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="exam">Exam</option>
                        <option value="assignment">Assignment</option>
                        <option value="project">Project</option>
                        <option value="quiz">Quiz</option>
                        <option value="participation">Participation</option>
                        <option value="practical">Practical</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Weight (%)"
                        value={assessment.weight}
                        onChange={(e) => handleUpdateAssessment(index, 'weight', parseInt(e.target.value) || 0)}
                        className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <input
                        type="date"
                        value={assessment.dueDate ? new Date(assessment.dueDate).toISOString().split('T')[0] : ''}
                        onChange={(e) => handleUpdateAssessment(index, 'dueDate', e.target.value ? new Date(e.target.value) : undefined)}
                        className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <input
                        type="number"
                        placeholder="Total marks"
                        value={assessment.totalMarks}
                        onChange={(e) => handleUpdateAssessment(index, 'totalMarks', parseInt(e.target.value))}
                        className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        onClick={() => handleRemoveAssessment(index)}
                        className="text-red-600 hover:text-red-700 font-medium text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="font-medium text-gray-900">
                  Total Weight: <span className={isWeightValid ? 'text-green-600' : 'text-red-600'}>{totalWeight}%</span>
                </span>
                <button
                  onClick={handleAddAssessment}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-100 text-blue-600 rounded hover:bg-blue-200 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Assessment
                </button>
              </div>

              <button
                onClick={handleSaveAssessments}
                disabled={!isWeightValid || loading}
                className="w-full bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 disabled:bg-gray-400 transition-colors font-medium"
              >
                {loading ? 'Saving...' : 'Save Course & Assessments'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CourseManagement;
