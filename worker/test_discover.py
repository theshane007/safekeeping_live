import unittest
from discover import canonical, make_payload, parse_response
class Tests(unittest.TestCase):
 def test_tracking(self):self.assertEqual(canonical('https://example.org/job?utm_source=x&b=2'),'example.org/job?b=2')
 def test_secrets(self):self.assertEqual(canonical('https://example.org/job?token=x'),'')
 def test_source_required(self):
  p={'org':'Test','title':'Professor','cat':'Jobs','listing':'https://example.org/job','kind':'Deadline','date':'2027-01-01'}
  self.assertIsNone(make_payload(p,set(),'2026-12-09'))
  self.assertIsNotNone(make_payload(p,{'example.org/job'},'2026-12-09'))
  self.assertIsNone(make_payload(p,{'example.org/job'},'2027-01-02'))
 def test_cited_response(self):
  import json
  p={'org':'Test','title':'Professor','cat':'Jobs','listing':'https://example.org/job','apply':'https://example.org/uncited','kind':'Rolling','check':['CV']}
  r={'output':[{'type':'message','content':[{'type':'output_text','text':json.dumps({'opportunities':[p]}),'annotations':[{'type':'url_citation','url':p['listing']}]}]}]}
  v=parse_response(r,'2026-12-09');self.assertEqual(len(v),1);self.assertEqual(v[0]['apply'],'');self.assertFalse(v[0]['verified'])
if __name__=='__main__':unittest.main()
