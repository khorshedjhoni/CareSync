type MongoErrorLike = {
  code?: unknown;
};

export function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  return (error as MongoErrorLike).code === 11000;
}
