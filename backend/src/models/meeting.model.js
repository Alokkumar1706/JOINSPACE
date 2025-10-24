import mongoose,{Schema} from "mongoose";

const meetingSchema =new Schema({
    user_id:{type:String},
    meetingCode:{type:String,reuired:true},
    date:{type:Date,default:Date.now,required:true},

});

const Meeting=mongoose.model("Meeting",meetingSchema);

export {Meeting};