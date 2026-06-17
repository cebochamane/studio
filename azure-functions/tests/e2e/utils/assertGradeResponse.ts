export function assertGradeResponse(response: any): void {
  if (!response || typeof response !== 'object') {
    throw new Error('Response must be a non-null object')
  }

  const keys = Object.keys(response)
  if (keys.length === 0) {
    throw new Error('Response must not be empty')
  }

  if (!('grade' in response)) {
    throw new Error('Missing required field: grade')
  }

  if (!('marks' in response)) {
    throw new Error('Missing required field: marks')
  }

  if ('breakdown' in response) {
    const bd = response.breakdown
    if (bd !== null && typeof bd !== 'object') {
      throw new Error('Optional field breakdown must be an object or null')
    }
  }
}

export default assertGradeResponse
