#!/usr/bin/env node
"use strict";
/**
 * Uhambo Lecture Backend - Integration Tests
 *
 * Run these tests to verify the lecture backend is working correctly
 * Usage: npx ts-node test-lectures.ts
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:7071/api';
const results = [];
/**
 * Helper function to make API requests
 */
async function apiCall(method, endpoint, data) {
    try {
        const url = `${API_BASE_URL}/${endpoint}`;
        const config = {
            method,
            url,
            headers: { 'Content-Type': 'application/json' },
        };
        if (data) {
            config.data = data;
        }
        const response = await (0, axios_1.default)(config);
        return response.data;
    }
    catch (err) {
        throw new Error(`API Error: ${err.response?.status} - ${err.response?.data?.error || err.message}`);
    }
}
/**
 * Create a dummy audio file for testing
 */
function createDummyAudioFile() {
    // This is a minimal WAV file header for testing
    // In production, use real audio files
    const wavBuffer = Buffer.alloc(44);
    // RIFF header
    wavBuffer.write('RIFF', 0);
    wavBuffer.writeUInt32LE(36, 4);
    wavBuffer.write('WAVE', 8);
    // fmt sub-chunk
    wavBuffer.write('fmt ', 12);
    wavBuffer.writeUInt32LE(16, 16);
    wavBuffer.writeUInt16LE(1, 20); // PCM
    wavBuffer.writeUInt16LE(1, 22); // Mono
    wavBuffer.writeUInt32LE(44100, 24); // Sample rate
    wavBuffer.writeUInt32LE(88200, 28); // Byte rate
    wavBuffer.writeUInt16LE(2, 32); // Block align
    wavBuffer.writeUInt16LE(16, 34); // Bits per sample
    // data sub-chunk
    wavBuffer.write('data', 36);
    wavBuffer.writeUInt32LE(0, 40);
    return wavBuffer.toString('base64');
}
/**
 * Run a test
 */
async function runTest(name, testFn) {
    const startTime = Date.now();
    try {
        console.log(`⏱️  Running: ${name}`);
        await testFn();
        const duration = Date.now() - startTime;
        results.push({ name, status: 'pass', duration });
        console.log(`✅ PASS: ${name} (${duration}ms)\n`);
    }
    catch (err) {
        const duration = Date.now() - startTime;
        results.push({ name, status: 'fail', duration, error: err.message });
        console.log(`❌ FAIL: ${name}\n   Error: ${err.message}\n`);
    }
}
/**
 * Test Suite
 */
async function runTests() {
    console.log('🧪 Uhambo Lecture Backend - Integration Tests\n');
    console.log(`API Base URL: ${API_BASE_URL}\n`);
    let uploadedLectureId;
    // Test 1: Upload Lecture
    await runTest('Upload Lecture', async () => {
        const audioFile = createDummyAudioFile();
        const response = await apiCall('POST', 'uploadLecture', {
            title: 'Test Lecture - Integration Test',
            course: 'TEST101',
            userId: 'testuser123',
            file: audioFile,
        });
        if (!response.success || !response.lectureId) {
            throw new Error('Upload failed - no lectureId returned');
        }
        uploadedLectureId = response.lectureId;
        console.log(`   📁 Lecture ID: ${uploadedLectureId}`);
        console.log(`   🌐 Blob URL: ${response.blobUrl}`);
    });
    // Test 2: Get Lectures
    await runTest('Get Lectures', async () => {
        const response = await apiCall('GET', 'getLectures?userId=testuser123');
        if (!Array.isArray(response.lectures)) {
            throw new Error('No lectures array in response');
        }
        console.log(`   📚 Found ${response.count} lecture(s)`);
        response.lectures.forEach((lecture) => {
            console.log(`   - ${lecture.title} (${lecture.processingStatus})`);
        });
    });
    // Test 3: Get Specific Lecture
    if (uploadedLectureId) {
        await runTest('Get Lecture by ID', async () => {
            const response = await apiCall('GET', `getLectures?userId=testuser123`);
            const lecture = response.lectures.find((l) => l.id === uploadedLectureId);
            if (!lecture) {
                throw new Error('Lecture not found in results');
            }
            console.log(`   ✓ Title: ${lecture.title}`);
            console.log(`   ✓ Course: ${lecture.course}`);
            console.log(`   ✓ Status: ${lecture.processingStatus}`);
        });
        // Test 4: Poll for Processing (optional)
        await runTest('Poll Lecture Status (5 attempts)', async () => {
            let attempts = 0;
            let lecture = null;
            while (attempts < 5) {
                const response = await apiCall('GET', `getLectures?userId=testuser123`);
                lecture = response.lectures.find((l) => l.id === uploadedLectureId);
                if (lecture?.processingStatus === 'completed') {
                    console.log(`   ✓ Processing completed!`);
                    console.log(`   • Summary: ${lecture.summary?.substring(0, 100)}...`);
                    console.log(`   • Concepts: ${lecture.keyConcepts?.length || 0} items`);
                    console.log(`   • Flashcards: ${lecture.flashcards?.length || 0} items`);
                    break;
                }
                console.log(`   Attempt ${attempts + 1}/5: Status = ${lecture?.processingStatus}`);
                attempts++;
                if (attempts < 5) {
                    await new Promise((resolve) => setTimeout(resolve, 2000));
                }
            }
            if (!lecture || lecture.processingStatus !== 'completed') {
                console.log(`   ⚠️  Processing still in progress after ${attempts} attempts`);
                console.log(`      This is normal - processing happens asynchronously`);
            }
        });
        // Test 5: Delete Lecture
        await runTest('Delete Lecture', async () => {
            const response = await apiCall('DELETE', 'deleteLecture', {
                lectureId: uploadedLectureId,
            });
            if (!response.success) {
                throw new Error('Delete failed');
            }
            console.log(`   ✓ Lecture deleted: ${uploadedLectureId}`);
        });
        // Test 6: Verify Deletion
        await runTest('Verify Deletion', async () => {
            const response = await apiCall('GET', `getLectures?userId=testuser123`);
            const deletedLecture = response.lectures.find((l) => l.id === uploadedLectureId);
            if (deletedLecture) {
                throw new Error('Lecture still exists after deletion');
            }
            console.log(`   ✓ Lecture successfully removed from database`);
        });
    }
    // Test 7: Error Handling - Missing Fields
    await runTest('Error Handling - Missing Fields', async () => {
        try {
            await apiCall('POST', 'uploadLecture', {
                title: 'Incomplete Lecture',
                // Missing course, userId, file
            });
            throw new Error('Should have failed with validation error');
        }
        catch (err) {
            if (err.message.includes('Invalid request')) {
                console.log(`   ✓ Correctly rejected invalid request`);
            }
            else {
                throw err;
            }
        }
    });
    // Test 8: Error Handling - Invalid Audio
    await runTest('Error Handling - Invalid Base64', async () => {
        try {
            await apiCall('POST', 'uploadLecture', {
                title: 'Bad Audio Lecture',
                course: 'TEST101',
                userId: 'testuser123',
                file: 'not-valid-base64!!!',
            });
            throw new Error('Should have failed with invalid file error');
        }
        catch (err) {
            if (err.message.includes('Invalid file format')) {
                console.log(`   ✓ Correctly rejected invalid base64`);
            }
            else {
                throw err;
            }
        }
    });
    // Print Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(60) + '\n');
    const passed = results.filter((r) => r.status === 'pass').length;
    const failed = results.filter((r) => r.status === 'fail').length;
    const totalTime = results.reduce((sum, r) => sum + r.duration, 0);
    results.forEach((result) => {
        const icon = result.status === 'pass' ? '✅' : '❌';
        const error = result.error ? ` - ${result.error}` : '';
        console.log(`${icon} ${result.name} (${result.duration}ms)${error}`);
    });
    console.log('\n' + '-'.repeat(60));
    console.log(`Total: ${passed} passed, ${failed} failed (${totalTime}ms total)`);
    console.log('-'.repeat(60) + '\n');
    // Exit with appropriate code
    process.exit(failed > 0 ? 1 : 0);
}
// Run tests
runTests().catch((err) => {
    console.error('Test suite error:', err);
    process.exit(1);
});
//# sourceMappingURL=test-lectures.js.map