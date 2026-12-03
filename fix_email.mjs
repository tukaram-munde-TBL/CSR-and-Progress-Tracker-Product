import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://fioehwoexsrshfnzdalb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpb2Vod29leHNyc2hmbnpkYWxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDc5NzgyNTIsImV4cCI6MjA2MzU1NDI1Mn0.V-XynlzmgcMr6cvTRe7udGDluP8MF9W5Zn9SiQBmktE'
);

async function run() {
  const { data, error } = await supabase.from('companies').select('*');
  if (error) {
    console.error('Error fetching companies:', error);
    return;
  }
  
  const prachay = data.find(c => c.name.includes('Prachay'));
  console.log('Found Prachay Foundation:', prachay);

  if (prachay) {
    const updatedContact = { ...prachay.csr_contact, email: '' };
    const { data: updateData, error: updateError } = await supabase
      .from('companies')
      .update({ csr_contact: updatedContact })
      .eq('id', prachay.id);
      
    if (updateError) {
      console.error('Error updating:', updateError);
    } else {
      console.log('Update successful:', updateData);
    }
  }
}

run();
