/** GOVEXA: Phối hợp công việc, Định kỳ, Trao đổi, Thông báo, Phòng ban. Logic ở packages/api/src/govexa. */
const express = require('express');
const { createGovexaHandlers } = require('@librechat/api');
const { requireJwtAuth } = require('~/server/middleware');
const models = require('~/models');

const router = express.Router();
const h = createGovexaHandlers(models);

router.use(requireJwtAuth);

router.get('/me', h.me);
router.get('/users', h.users);
router.get('/counts', h.counts);
router.get('/attention', h.attention);

router.get('/departments', h.listDepartments);
router.post('/departments', h.createDepartment);
router.put('/departments/:id/members', h.setDepartmentMembers);
router.delete('/departments/:id', h.deleteDepartment);

router.get('/tasks', h.listTasks);
router.post('/tasks', h.createTask);
router.get('/tasks/:id', h.getTask);
router.patch('/tasks/:id', h.updateTask);
router.get('/tasks/:id/messages', h.taskMessages);
router.post('/tasks/:id/messages', h.postTaskMessage);

router.get('/recurring', h.listRecurring);
router.post('/recurring', h.createRecurring);
router.patch('/recurring/:id', h.updateRecurring);

router.get('/threads', h.listThreads);
router.post('/threads', h.createThread);
router.get('/threads/:id/messages', h.threadMessages);
router.post('/threads/:id/messages', h.postThreadMessage);

router.get('/notifications', h.notifications);
router.post('/notifications/read', h.readNotifications);

module.exports = router;
