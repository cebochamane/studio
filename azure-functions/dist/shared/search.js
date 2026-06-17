"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchLectureChunks = exports.indexLectureTranscript = void 0;
const search_documents_1 = require("@azure/search-documents");
const core_auth_1 = require("@azure/core-auth");
const env_1 = require("./env");
const chunking_1 = require("./chunking");
function getSearchConfig() {
    const endpoint = env_1.envConfig.getOptional('searchEndpoint');
    const apiKey = env_1.envConfig.getOptional('searchApiKey');
    const indexName = env_1.envConfig.getOptional('searchIndexName') || 'lecture-chunks';
    if (!endpoint || !apiKey) {
        throw new Error('Azure AI Search not configured');
    }
    return { endpoint, apiKey, indexName };
}
function escapeFilterValue(value) {
    return value.replace(/'/g, "''");
}
async function ensureIndexExists() {
    const { endpoint, apiKey, indexName } = getSearchConfig();
    const indexClient = new search_documents_1.SearchIndexClient(endpoint, new core_auth_1.AzureKeyCredential(apiKey));
    try {
        await indexClient.getIndex(indexName);
        return;
    }
    catch {
        // Continue to create if missing
    }
    const index = {
        name: indexName,
        fields: [
            { name: 'id', type: 'Edm.String', key: true, filterable: true },
            { name: 'userId', type: 'Edm.String', filterable: true },
            { name: 'lectureId', type: 'Edm.String', filterable: true },
            { name: 'title', type: 'Edm.String', searchable: true },
            { name: 'sourceType', type: 'Edm.String', filterable: true },
            { name: 'chunkText', type: 'Edm.String', searchable: true },
            { name: 'createdAt', type: 'Edm.DateTimeOffset', filterable: true, sortable: true }
        ]
    };
    await indexClient.createIndex(index);
}
function getSearchClient() {
    const { endpoint, apiKey, indexName } = getSearchConfig();
    return new search_documents_1.SearchClient(endpoint, indexName, new core_auth_1.AzureKeyCredential(apiKey));
}
async function indexLectureTranscript(params) {
    await ensureIndexExists();
    const { lectureId, userId, title, transcript } = params;
    const sourceType = params.sourceType || 'lecture';
    const createdAt = new Date().toISOString();
    const chunks = (0, chunking_1.chunkText)(transcript);
    if (chunks.length === 0)
        return 0;
    const client = getSearchClient();
    const documents = chunks.map(chunk => ({
        id: `${lectureId}_${chunk.index}`,
        userId,
        lectureId,
        title,
        sourceType,
        chunkText: chunk.text,
        createdAt
    }));
    await client.mergeOrUploadDocuments(documents);
    return documents.length;
}
exports.indexLectureTranscript = indexLectureTranscript;
async function searchLectureChunks(params) {
    await ensureIndexExists();
    const { query, userId, lectureId } = params;
    const topK = params.topK ?? 5;
    const client = getSearchClient();
    const filters = [`userId eq '${escapeFilterValue(userId)}'`];
    if (lectureId) {
        filters.push(`lectureId eq '${escapeFilterValue(lectureId)}'`);
    }
    const results = [];
    const response = await client.search(query, {
        filter: filters.join(' and '),
        top: topK
    });
    for await (const item of response.results) {
        const doc = item.document;
        results.push({
            lectureId: doc.lectureId,
            title: doc.title,
            excerpt: doc.chunkText.slice(0, 220),
            score: item.score || 0
        });
    }
    return results;
}
exports.searchLectureChunks = searchLectureChunks;
//# sourceMappingURL=search.js.map