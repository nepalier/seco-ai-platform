/** express-validator rules for dashboard user management. */
'use strict';
const { body, param } = require('express-validator');

const name = body('name').trim().isLength({ min: 2, max: 120 })
  .withMessage('Name must contain between 2 and 120 characters.');
const email = body('email').trim().isEmail().withMessage('Enter a valid email address.')
  .normalizeEmail({ gmail_remove_dots: false });
const roleId = body('roleId').isInt({ min: 1 }).withMessage('Select a valid role.').toInt();
const status = body('status').optional().isIn(['active', 'inactive'])
  .withMessage('Status must be active or inactive.');
const strongPassword = (optional = false) => {
  let rule = body('password');
  if (optional) rule = rule.optional({ values: 'falsy' });
  return rule.isLength({ min: 8, max: 72 })
    .withMessage('Password must contain between 8 and 72 characters.')
    .matches(/[a-z]/).withMessage('Password must contain a lowercase letter.')
    .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain a number.')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must contain a special character.');
};

const createUserValidation = [name, email, strongPassword(), roleId];
const updateUserValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid user ID.').toInt(),
  name, email, strongPassword(true), roleId, status,
];
const userIdValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid user ID.').toInt(),
];

module.exports = { createUserValidation, updateUserValidation, userIdValidation };
