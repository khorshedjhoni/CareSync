type MongoErrorLike = {
  code?: unknown;
};

export function getErrorCode(error: unknown): number | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  const code = (error as MongoErrorLike).code;
  return typeof code === "number" ? code : null;
}

export function isDuplicateKeyError(error: unknown): boolean {
  return getErrorCode(error) === 11000;
}
