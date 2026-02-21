export interface ISendOffer {
  senderId: string;
  receiverId: string;
  title: string;
  description: string;
  price: number;
  scheduledDate: string;
  scheduledTime: string;
  estimatedArrival: string;
  estimatedWorkTime: string;
  location: string;
}
