const validatePart = (part, schema) => (req, res, next) => {
  const result = schema.safeParse(req[part]);
  if (!result.success) {
    return next(result.error);
  }
  req[part === 'query' ? 'validatedQuery' : part === 'params' ? 'validatedParams' : 'validatedBody'] =
    result.data;
  return next();
};

export const validateBody = (schema) => validatePart('body', schema);
export const validateQuery = (schema) => validatePart('query', schema);
export const validateParams = (schema) => validatePart('params', schema);
