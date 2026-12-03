const mongoose=require('mongoose');
const productSchema=new mongoose.Schema({
 name:{type:String,required:true},
 price:{type:Number,min:0},
 category:{type:String},
 stock:{type:Number},
 availability:{type:String,enum:['Available','Out of Stock']}
});
module.exports=mongoose.model('Product',productSchema);
