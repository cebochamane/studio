// Grade Intelligence Dashboard - Wave 2
// Real-time grade tracking, forecasting and academic advice

import React, { useState, useEffect } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ComposedChart,
  ProgressBar
} from 'recharts';
import {
  AlertCircle, TrendingUp, Target, AlertTriangle, CheckCircle, BookOpen,
  Zap, Brain, TrendingDown, Award, Clock
} from 'lucide-react';
import { apiGet } from '../../lib/api';

interface CourseMetrics {
  course_id: string;
  current_average: number;
  accounted_weight: number;
  remaining_weight: number;
  projected_final: number;
  required_average_for_target: number | null;
  pass_probability: number;
}

interface AdviceResult {
  source: 'ai' | 'rules';
  advice: string[];
  metrics: CourseMetrics;
}

interface CourseMeta {
  id: string;
  module_name: string;
  lecturer_name?: string;
  semester?: string;
  credits?: number;
  target_grade?: number;
  education_level?: string | null;
}

interface GradeIntelligenceDashboardProps {
  courseId: string;
  userId: string;
  courseMeta?: CourseMeta;
}

const RiskLevel = {
  SAFE: 'safe',
  CAUTION: 'caution',
  HIGH: 'high',
  CRITICAL: 'critical'
} as const;

const getRiskLevel = (metrics: CourseMetrics, targetGrade?: number): typeof RiskLevel[keyof typeof RiskLevel] => {
  const target = targetGrade ?? 70;
  const reqAvg = metrics.required_average_for_target;

  if (reqAvg === null) {
    return metrics.projected_final >= target - 1 ? RiskLevel.SAFE : RiskLevel.CRITICAL;
  }
  if (reqAvg > 100) return RiskLevel.CRITICAL;
  if (reqAvg > 85) return RiskLevel.HIGH;
  if (reqAvg > 75) return RiskLevel.CAUTION;
  return RiskLevel.SAFE;
};

const getRiskColor = (level: string): string => {
  switch (level) {
    case RiskLevel.SAFE: return 'text-green-600';
    case RiskLevel.CAUTION: return 'text-yellow-600';
    case RiskLevel.HIGH: return 'text-orange-600';
    case RiskLevel.CRITICAL: return 'text-red-600';
    default: return 'text-gray-600';
  }
};

const getBgColor = (level: string): string => {
  switch (level) {
    case RiskLevel.SAFE: return 'bg-green-50 border-green-200';
    case RiskLevel.CAUTION: return 'bg-yellow-50 border-yellow-200';
    case RiskLevel.HIGH: return 'bg-orange-50 border-orange-200';
    case RiskLevel.CRITICAL: return 'bg-red-50 border-red-200';
    default: return 'bg-gray-50 border-gray-200';
  }
};

export const GradeIntelligenceDashboard: React.FC<GradeIntelligenceDashboardProps> = ({
  courseId,
  userId,
  courseMeta,
}) => {
  const [metrics, setMetrics] = useState<CourseMetrics | null>(null);
  const [advice, setAdvice] = useState<AdviceResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timer | null>(null);

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 30000); // Refresh every 30s
    setRefreshInterval(interval);
    return () => clearInterval(interval);
  }, [courseId, userId]);

  const loadMetrics = async () => {
    try {
      const metricsResult = await apiGet<CourseMetrics>(`/grades/courses/${courseId}/metrics?user_id=${userId}`);
      if (!metricsResult.success || !metricsResult.data) throw new Error('Failed to load metrics');
      setMetrics(metricsResult.data);

      // Load advice after metrics
      const adviceResult = await apiGet<AdviceResult>(`/grades/courses/${courseId}/advice?user_id=${userId}`);
      if (adviceResult.success && adviceResult.data) {
        setAdvice(adviceResult.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading metrics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className={`border rounded-lg p-4 ${getBgColor(RiskLevel.CRITICAL)}`}>
        <div className="flex items-center gap-2">
          <AlertCircle className={getRiskColor(RiskLevel.CRITICAL)} />
          <p>{error || 'Failed to load course metrics'}</p>
        </div>
      </div>
    );
  }

  const riskLevel = getRiskLevel(metrics, courseMeta?.target_grade);
  const target = courseMeta?.target_grade ?? 70;
  const isHS = courseMeta?.education_level === 'high_school';
  const subjectLabel = isHS ? 'Subject' : 'Course';
  const teacherLabel = isHS ? 'Teacher' : 'Lecturer';
  const termLabel = isHS ? 'Term' : 'Semester';

  // Chart data for progress
  const progressData = [
    {
      name: 'Accounted',
      value: metrics.accounted_weight,
      fill: '#10b981'
    },
    {
      name: 'Remaining',
      value: metrics.remaining_weight,
      fill: '#d1d5db'
    }
  ];

  // Chart data for grade trajectory
  const trajectoryData = [
    { name: 'Current', grade: metrics.current_average, target },
    { name: 'Projected', grade: metrics.projected_final, target }
  ];

  return (
    <div className="space-y-6 p-6 bg-gray-50">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{courseMeta?.module_name || subjectLabel}</h1>
            <p className="text-gray-600 mt-1">{courseMeta?.lecturer_name && `${teacherLabel}: ${courseMeta.lecturer_name}`}</p>
            {courseMeta?.semester && <p className="text-sm text-gray-500">{termLabel}: {courseMeta.semester}</p>}
          </div>
          <div className={`text-right p-3 rounded-lg border ${getBgColor(riskLevel)}`}>
            <p className="text-sm text-gray-600">Risk Level</p>
            <p className={`text-xl font-bold ${getRiskColor(riskLevel)} uppercase`}>{riskLevel}</p>
          </div>
        </div>
      </div>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Current Average */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Current Average</p>
              <p className="text-3xl font-bold text-blue-600">{metrics.current_average.toFixed(1)}%</p>
            </div>
            <BookOpen className="w-8 h-8 text-blue-300" />
          </div>
          <p className="text-xs text-gray-500 mt-2">Based on {metrics.accounted_weight.toFixed(1)}% of work</p>
        </div>

        {/* Projected Final */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Projected Final</p>
              <p className={`text-3xl font-bold ${
                metrics.projected_final >= target ? 'text-green-600' : 'text-orange-600'
              }`}>
                {metrics.projected_final.toFixed(1)}%
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-300" />
          </div>
          <p className="text-xs text-gray-500 mt-2">Assuming 75% on remaining work</p>
        </div>

        {/* Required Average */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Required on Remaining</p>
              {metrics.required_average_for_target === null ? (
                <p className="text-3xl font-bold text-gray-400">—</p>
              ) : metrics.required_average_for_target > 100 ? (
                <p className="text-3xl font-bold text-red-600">Impossible</p>
              ) : (
                <p className={`text-3xl font-bold ${
                  metrics.required_average_for_target > 85 ? 'text-red-600' : 'text-green-600'
                }`}>
                  {metrics.required_average_for_target.toFixed(1)}%
                </p>
              )}
            </div>
            <Target className="w-8 h-8 text-red-300" />
          </div>
          <p className="text-xs text-gray-500 mt-2">To reach {target}% target</p>
        </div>

        {/* Pass Probability */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Pass Probability</p>
              <p className={`text-3xl font-bold ${
                metrics.pass_probability > 0.7 ? 'text-green-600' :
                metrics.pass_probability > 0.4 ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {(metrics.pass_probability * 100).toFixed(0)}%
              </p>
            </div>
            <Zap className="w-8 h-8 text-yellow-300" />
          </div>
          <p className="text-xs text-gray-500 mt-2">Estimated success rate</p>
        </div>
      </div>

      {/* Workload Progress */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5" />
          {subjectLabel} Progress
        </h2>
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Completed: {metrics.accounted_weight.toFixed(1)}%</span>
            <span>Remaining: {metrics.remaining_weight.toFixed(1)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-blue-600 h-3 rounded-full"
              style={{ width: `${Math.max(0, Math.min(100, metrics.accounted_weight))}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Grade Trajectory */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Grade Trajectory
        </h2>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={trajectoryData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis domain={[0, 100]} />
            <Tooltip />
            <Legend />
            <Bar dataKey="grade" fill="#3b82f6" name="Your Grade" />
            <Line type="monotone" dataKey="target" stroke="#ef4444" name="Target" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Academic Advice */}
      {advice && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5" />
            Academic Advice
            {advice.source === 'ai' && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded ml-auto">AI-Powered</span>}
          </h2>
          <ul className="space-y-2">
            {advice.advice.map((item, idx) => (
              <li key={idx} className="flex gap-2 text-gray-700">
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Risk Indicators */}
      {metrics.required_average_for_target !== null && metrics.required_average_for_target > 100 && (
        <div className={`border rounded-lg p-4 ${getBgColor(RiskLevel.CRITICAL)}`}>
          <div className="flex items-start gap-3">
            <AlertTriangle className={`w-5 h-5 mt-0.5 flex-shrink-0 ${getRiskColor(RiskLevel.CRITICAL)}`} />
            <div>
              <p className="font-semibold text-gray-900">Target Impossible</p>
              <p className="text-sm text-gray-600 mt-1">
                Achieving your target grade requires more than 100% on remaining assessments.
                Consider speaking with your {isHS ? 'teacher' : 'lecturer'} about mitigation options.
              </p>
            </div>
          </div>
        </div>
      )}

      {metrics.pass_probability < 0.4 && (
        <div className={`border rounded-lg p-4 ${getBgColor(RiskLevel.HIGH)}`}>
          <div className="flex items-start gap-3">
            <AlertTriangle className={`w-5 h-5 mt-0.5 flex-shrink-0 ${getRiskColor(RiskLevel.HIGH)}`} />
            <div>
              <p className="font-semibold text-gray-900">Low Pass Probability</p>
              <p className="text-sm text-gray-600 mt-1">
                Based on your current performance, there's a significant risk of not reaching your target.
                Contact your {isHS ? 'teacher' : 'lecturer'} and consider additional study support.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Last Updated */}
      <div className="text-center text-xs text-gray-500 mt-4">
        <p>Last updated: {new Date().toLocaleTimeString()}</p>
        <button
          onClick={loadMetrics}
          className="text-blue-600 hover:text-blue-700 underline mt-1"
        >
          Refresh now
        </button>
      </div>
    </div>
  );
};

export default GradeIntelligenceDashboard;
