const express=require('express');
const router=express.Router();
const Product=require('../models/Product');
router.post('/',async(req,res)=>{try{const p=await Product.create(req.body);res.status(201).json(p);}catch(e){res.status(400).json(e);}});
router.get('/',async(req,res)=>{res.json(await Product.find());});
router.get('/:id',async(req,res)=>{res.json(await Product.findById(req.params.id));});
router.put('/:id',async(req,res)=>{res.json(await Product.findByIdAndUpdate(req.params.id,req.body,{new:true}));});
router.delete('/:id',async(req,res)=>{await Product.findByIdAndDelete(req.params.id);res.json({message:'Deleted'});});
module.exports=router;
