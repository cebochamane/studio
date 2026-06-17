// Wave 2: Grade Dashboard - Main Component
// Displays course grades, calculations, and academic performance metrics

import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertCircle, TrendingUp, Target, AlertTriangle, CheckCircle, BookOpen } from 'lucide-react';
import { GradeCalculationResult, Course } from '@/types/grade';
import { persistenceApi } from '@/features/persistence/persistenceApi';
import { apiGet, apiPut } from '@/lib/api';

interface GradeDashboardProps {
  courseId: string;
  userId: string;
}

interface CourseWithGrades extends Course {
  calculations: GradeCalculationResult;
  riskFlags: any[];
  historicalData: any[];
}

export const GradeDashboard: React.FC<GradeDashboardProps> = ({ courseId, userId }) => {
  const [courseData, setCourseData] = useState<CourseWithGrades | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [savingAssessmentId, setSavingAssessmentId] = useState<string | null>(null);

  useEffect(() => {
    loadCourseGrades();
  }, [courseId, userId]);

  const loadCourseGrades = async () => {
    try {
      setLoading(true);
      const response = await apiGet<CourseWithGrades>(`courses/${courseId}/grades`);
      if (!response.success || !response.data) throw new Error(response.error || 'Failed to load grades');
      setCourseData(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading grades');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordGrade = async (assessmentId: string) => {
    try {
      const score = draftScores[assessmentId];
      if (score == null || score === '') return;
      setSavingAssessmentId(assessmentId);
      const response = await apiPut(`courses/${courseId}/assessments/${assessmentId}/grade`, {
        score: Number(score),
        maxScore: 100
      });
      if (!response.success) throw new Error(response.error || 'Failed to save grade');
      setDraftScores(prev => ({ ...prev, [assessmentId]: '' }));
      await loadCourseGrades();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error saving grade');
    } finally {
      setSavingAssessmentId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error || !courseData) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center gap-2 text-red-800">
          <AlertCircle className="w-5 h-5" />
          <p>{error || 'Failed to load course grades'}</p>
        </div>
      </div>
    );
  }

  const { course, calculations, riskFlags, historicalData } = courseData;
  const calc = calculations.summary || calculations;

  return (
    <div className="space-y-6 p-6 bg-gray-50">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-3xl font-bold text-gray-900">{course.name}</h1>
        {course.code && <p className="text-gray-600">{course.code}</p>}
        {course.lecturerName && <p className="text-sm text-gray-500">Lecturer: {course.lecturerName}</p>}
      </div>

      {/* Risk Alerts */}
      {riskFlags.length > 0 && (
        <div className="space-y-2">
          {riskFlags.map(risk => (
            <div
              key={risk.id}
              className={`flex items-start gap-3 p-4 rounded-lg border ${
                risk.severity === 'critical' ? 'bg-red-50 border-red-200' :
                risk.severity === 'high' ? 'bg-orange-50 border-orange-200' :
                'bg-yellow-50 border-yellow-200'
              }`}
            >
              <AlertTriangle className={`w-5 h-5 mt-0.5 flex-shrink-0 ${
                risk.severity === 'critical' ? 'text-red-600' :
                risk.severity === 'high' ? 'text-orange-600' :
                'text-yellow-600'
              }`} />
              <div>
                <p className={`font-semibold ${
                  risk.severity === 'critical' ? 'text-red-900' :
                  risk.severity === 'high' ? 'text-orange-900' :
                  'text-yellow-900'
                }`}>
                  {risk.riskType.replace(/_/g, ' ').toUpperCase()}
                </p>
                <p className="text-sm text-gray-700 mt-1">{risk.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Current Average */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 font-medium">Current Average</p>
            <BookOpen className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{calc.currentAverage?.toFixed(1) || '—'}%</p>
          <p className="text-sm text-gray-500 mt-1">Based on completed assessments</p>
        </div>

        {/* Weighted Average */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 font-medium">Weighted Average</p>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{calc.weightedAverage?.toFixed(1) || '—'}%</p>
          <p className="text-sm text-gray-500 mt-1">Weighted by assessment weight</p>
        </div>

        {/* Projected Final Grade */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 font-medium">Projected Final Grade</p>
            <Target className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{calc.projectedFinalGrade?.toFixed(1) || '—'}%</p>
          <p className="text-sm text-gray-500 mt-1">Assuming average on remaining</p>
        </div>

        {/* Required for Target */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-600 font-medium">Required Score</p>
            <CheckCircle className="w-5 h-5 text-indigo-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{calc.requiredScoreForTarget?.toFixed(1) || '—'}%</p>
          <p className="text-sm text-gray-500 mt-1">For target {course.targetGrade || 'C'}</p>
        </div>
      </div>

      {/* Remaining Weight Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold text-gray-900 mb-4">Course Progress</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Completed Assessments</span>
                <span className="font-semibold text-gray-900">
                  {calculations.assessmentBreakdown?.filter(a => a.marksPercentage !== undefined).length || 0}/
                  {calculations.assessmentBreakdown?.length || 0}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      calculations.assessmentBreakdown
                        ? (calculations.assessmentBreakdown.filter(a => a.marksPercentage !== undefined).length / calculations.assessmentBreakdown.length) * 100
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Remaining Weight</span>
                <span className="font-semibold text-gray-900">{calc.remainingWeight?.toFixed(1) || 0}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-yellow-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${calc.remainingWeight || 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pass Likelihood */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold text-gray-900 mb-4">Pass Likelihood</h3>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="relative w-32 h-32">
                <ResponsiveContainer width={128} height={128}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Pass', value: calc.passLikelihood || 0 },
                        { name: 'Risk', value: 100 - (calc.passLikelihood || 0) }
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={64}
                      dataKey="value"
                    >
                      <Cell fill="#10b981" />
                      <Cell fill="#ef4444" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="text-3xl font-bold text-green-600">{calc.passLikelihood?.toFixed(0) || 0}%</p>
              <p className="text-sm text-gray-600 mt-2">
                {calc.passLikelihood >= 95 ? 'Very High' :
                 calc.passLikelihood >= 80 ? 'High' :
                 calc.passLikelihood >= 60 ? 'Moderate' :
                 'Low'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Assessment Breakdown */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Assessment Breakdown</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Assessment</th>
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Type</th>
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Weight</th>
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Mark</th>
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Contribution</th>
                <th className="text-left py-2 px-3 text-gray-600 font-medium">Update</th>
              </tr>
            </thead>
            <tbody>
              {calculations.assessmentBreakdown?.map(assessment => (
                <tr key={assessment.assessmentId} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-3 font-medium text-gray-900">{assessment.name}</td>
                  <td className="py-3 px-3 text-gray-600">
                    <span className="inline-block px-2 py-1 bg-gray-100 rounded text-xs">
                      {assessment.type}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-gray-600">{assessment.weight}%</td>
                  <td className="py-3 px-3 font-semibold text-gray-900">
                    {assessment.marksPercentage !== undefined
                      ? `${assessment.marksPercentage.toFixed(1)}%`
                      : <span className="text-gray-400">Pending</span>
                    }
                  </td>
                  <td className="py-3 px-3">
                    {assessment.contributionToGrade !== undefined
                      ? `+${assessment.contributionToGrade.toFixed(1)}%`
                      : <span className="text-gray-400">—</span>
                    }
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="Score"
                        value={draftScores[assessment.assessmentId] || ''}
                        onChange={(e) => setDraftScores(prev => ({ ...prev, [assessment.assessmentId]: e.target.value }))}
                        className="w-24 px-2 py-1 border border-gray-300 rounded"
                      />
                      <button
                        onClick={() => handleRecordGrade(assessment.assessmentId)}
                        disabled={savingAssessmentId === assessment.assessmentId}
                        className="px-3 py-1 rounded bg-blue-500 text-white hover:bg-blue-600 disabled:bg-gray-400"
                      >
                        {savingAssessmentId === assessment.assessmentId ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historical Trend Chart */}
      {historicalData && historicalData.length > 1 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold text-gray-900 mb-4">Grade Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={historicalData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="snapshotDate" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="weightedAverage"
                stroke="#3b82f6"
                dot={false}
                name="Weighted Average"
              />
              <Line
                type="monotone"
                dataKey="projectedFinalGrade"
                stroke="#8b5cf6"
                dot={false}
                name="Projected Final"
                strokeDasharray="5 5"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Refresh Button */}
      <div className="text-center">
        <button
          onClick={loadCourseGrades}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          Refresh Data
        </button>
      </div>
    </div>
  );
};

export default GradeDashboard;
