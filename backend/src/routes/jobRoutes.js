'use strict';
const {Router}=require('express');
const {jobController}=require('../controllers/jobController');
const {jobService}=require('../services/jobService');
const {jobRepository}=require('../repositories/jobRepository');
const {requireAuth}=require('../middleware/requireAuth');
// Public reads remain restricted to the D01 test harness.
module.exports=function jobRoutes(db, authOptions) {
  const router=Router();
  const controller=jobController(jobService(jobRepository(db)));
  router.use((req,res,next)=>{
    if(req.headers.authorization===undefined || !authOptions) return next();
    return requireAuth(authOptions)(req,res,next);
  });
  router.get('/',controller.list); router.get('/:jobId',controller.detail);
  return router;
};
module.exports.employerJobRoutes = function employerJobRoutes(options) {
  const express = require('express');
  const {ApiError} = require('../middleware/errorHandler');
  const {requireRole} = require('../middleware/requireRole');
  const {noQuery} = require('./registrationRoutes');
  const controller = require('../controllers/jobController').employerJobController(options);
  const router = Router(), guards = [requireAuth(options),requireRole('EMPLOYER')];
  router.get('/employer/jobs',...guards,(req,res,next)=>{
    if (req.headers['transfer-encoding'] || (req.headers['content-length'] && req.headers['content-length']!=='0')) return next(new ApiError(400,'INVALID_QUERY','GET không nhận body.'));
    next();
  },controller.list);
  router.post('/jobs',...guards,noQuery,(req,res,next)=>{
    if (!req.is('application/json')) return next(new ApiError(415,'UNSUPPORTED_MEDIA_TYPE','Yêu cầu dùng JSON.'));
    next();
  },express.json({limit:'128kb'}),controller.create);
  return router;
};
