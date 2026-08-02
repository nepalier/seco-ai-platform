/** Complete administration user-management controller. @module controllers/UserController */
'use strict';

const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');
const { User } = require('../models/User');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const BCRYPT_ROUNDS = Math.min(Math.max(Number(process.env.BCRYPT_ROUNDS || 12), 10), 14);

function httpError(statusCode, message, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function validationMessages(req) {
  return validationResult(req).array({ onlyFirstError: true }).map((error) => error.msg);
}

function notice(value) {
  return ({ created: 'User created successfully.', updated: 'User updated successfully.', deleted: 'User deleted successfully.' })[value] || null;
}

async function renderForm(res, view, { title, account = {}, values = {}, errors = [], status = 422 }) {
  const roles = await User.roles();
  return res.status(status).render(view, {
    title, active: 'users', roles, account, values, errors,
    breadcrumbs: [{ label: 'Dashboard', href: '/admin' }, { label: 'Users', href: '/admin/users' }, { label: title }],
  });
}

/** List users with bounded pagination and name/email/role search. */
async function list(req, res, next) {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const search = String(req.query.q || '').trim().slice(0, 120);
    const { users, total } = await User.paginate({ page, limit, search });
    const pages = Math.max(Math.ceil(total / limit), 1);
    const currentPage = Math.min(page, pages);
    if (currentPage !== page && total) return res.redirect(`/admin/users?page=${currentPage}&limit=${limit}&q=${encodeURIComponent(search)}`);
    res.status(200).render('users/list', {
      title: 'Users', active: 'users', users, search,
      pagination: { page: currentPage, limit, total, pages },
      notice: notice(req.query.notice),
      breadcrumbs: [{ label: 'Dashboard', href: '/admin' }, { label: 'Users' }],
    });
  } catch (error) { next(error); }
}

/** Render the create-user form. */
async function createPage(req, res, next) {
  try { await renderForm(res, 'users/create', { title: 'Create User', status: 200 }); }
  catch (error) { next(error); }
}

/** Validate, hash, and create a user. */
async function create(req, res, next) {
  try {
    const errors = validationMessages(req);
    const values = { name: req.body.name, email: req.body.email, roleId: req.body.roleId };
    if (errors.length) return renderForm(res, 'users/create', { title: 'Create User', values, errors });
    const roleId = Number(req.body.roleId);
    if (!await User.roleExists(roleId)) errors.push('The selected role is unavailable.');
    if (await User.emailExists(req.body.email)) errors.push('A user with this email already exists.');
    if (errors.length) return renderForm(res, 'users/create', { title: 'Create User', values, errors });
    const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
    await User.create({ name: req.body.name, email: req.body.email, passwordHash, roleId });
    res.redirect(303, '/admin/users?notice=created');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return renderForm(res, 'users/create', { title: 'Create User', values: req.body, errors: ['A user with this email already exists.'] });
    next(error);
  }
}

/** Render an existing user's edit form. */
async function editPage(req, res, next) {
  try {
    const errors = validationMessages(req);
    if (errors.length) throw httpError(400, errors[0], 'INVALID_USER_ID');
    const account = await User.findById(Number(req.params.id));
    if (!account) throw httpError(404, 'User was not found.', 'USER_NOT_FOUND');
    await renderForm(res, 'users/edit', { title: 'Edit User', account, values: account, status: 200 });
  } catch (error) { next(error); }
}

/** Validate and update profile, role, status, and optional password. */
async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    const errors = validationMessages(req);
    if (!Number.isSafeInteger(id) || id < 1) throw httpError(400, 'Invalid user ID.', 'INVALID_USER_ID');
    const account = await User.findById(id);
    if (!account) throw httpError(404, 'User was not found.', 'USER_NOT_FOUND');
    const values = { ...req.body, id, role_id: Number(req.body.roleId) };
    const roleId = Number(req.body.roleId);
    if (id === req.user.id && (roleId !== Number(account.role_id) || req.body.status === 'inactive')) {
      errors.push('You cannot change your own role or deactivate your own account.');
    }
    if (Number.isSafeInteger(roleId) && roleId > 0 && !await User.roleExists(roleId)) {
      errors.push('The selected role is unavailable.');
    }
    if (await User.emailExists(req.body.email, id)) errors.push('A user with this email already exists.');
    if (errors.length) return renderForm(res, 'users/edit', { title: 'Edit User', account, values, errors });
    const passwordHash = req.body.password ? await bcrypt.hash(req.body.password, BCRYPT_ROUNDS) : null;
    await User.update(id, {
      name: req.body.name, email: req.body.email, roleId,
      status: req.body.status, passwordHash,
    });
    res.redirect(303, '/admin/users?notice=updated');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return next(httpError(409, 'A user with this email already exists.', 'EMAIL_EXISTS'));
    next(error);
  }
}

/** Permanently delete a user, while protecting the current administrator. */
async function remove(req, res, next) {
  try {
    const errors = validationMessages(req);
    if (errors.length) throw httpError(400, errors[0], 'INVALID_USER_ID');
    const id = Number(req.params.id);
    if (id === req.user.id) throw httpError(400, 'You cannot delete your own account.', 'SELF_DELETE_FORBIDDEN');
    if (!await User.delete(id)) throw httpError(404, 'User was not found.', 'USER_NOT_FOUND');
    res.redirect(303, '/admin/users?notice=deleted');
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') return next(httpError(409, 'This user owns related records and cannot be deleted.', 'USER_IN_USE'));
    next(error);
  }
}

module.exports = { list, createPage, create, editPage, update, remove };
