import { SearchClient, SearchIndexClient, SearchIndex } from '@azure/search-documents';
import { AzureKeyCredential } from '@azure/core-auth';
import { envConfig } from './env';
import { chunkText } from './chunking';

export interface SearchChunkDocument {
  id: string;
  userId: string;
  lectureId: string;
  title: string;
  sourceType: string;
  chunkText: string;
  createdAt: string;
}

export interface SearchResultItem {
  lectureId: string;
  title: string;
  excerpt: string;
  score: number;
}

function getSearchConfig() {
  const endpoint = envConfig.getOptional('searchEndpoint');
  const apiKey = envConfig.getOptional('searchApiKey');
  const indexName = envConfig.getOptional('searchIndexName') || 'lecture-chunks';

  if (!endpoint || !apiKey) {
    throw new Error('Azure AI Search not configured');
  }

  return { endpoint, apiKey, indexName };
}

function escapeFilterValue(value: string): string {
  return value.replace(/'/g, "''");
}

async function ensureIndexExists(): Promise<void> {
  const { endpoint, apiKey, indexName } = getSearchConfig();
  const indexClient = new SearchIndexClient(endpoint, new AzureKeyCredential(apiKey));

  try {
    await indexClient.getIndex(indexName);
    return;
  } catch {
    // Continue to create if missing
  }

  const index: SearchIndex = {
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

function getSearchClient(): SearchClient<SearchChunkDocument> {
  const { endpoint, apiKey, indexName } = getSearchConfig();
  return new SearchClient<SearchChunkDocument>(endpoint, indexName, new AzureKeyCredential(apiKey));
}

export async function indexLectureTranscript(params: {
  lectureId: string;
  userId: string;
  title: string;
  transcript: string;
  sourceType?: string;
}): Promise<number> {
  await ensureIndexExists();

  const { lectureId, userId, title, transcript } = params;
  const sourceType = params.sourceType || 'lecture';
  const createdAt = new Date().toISOString();
  const chunks = chunkText(transcript);

  if (chunks.length === 0) return 0;

  const client = getSearchClient();
  const documents: SearchChunkDocument[] = chunks.map(chunk => ({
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

export async function searchLectureChunks(params: {
  query: string;
  userId: string;
  topK?: number;
  lectureId?: string;
}): Promise<SearchResultItem[]> {
  await ensureIndexExists();

  const { query, userId, lectureId } = params;
  const topK = params.topK ?? 5;
  const client = getSearchClient();

  const filters: string[] = [`userId eq '${escapeFilterValue(userId)}'`];
  if (lectureId) {
    filters.push(`lectureId eq '${escapeFilterValue(lectureId)}'`);
  }

  const results: SearchResultItem[] = [];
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
