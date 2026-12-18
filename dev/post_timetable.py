import urllib.request, json

data = json.dumps({"class_id":1,"subject_id":1,"day_of_week":1,"start_time":"09:00:00","end_time":"10:00:00","room":"Room 101"}).encode()
req = urllib.request.Request('http://localhost:8082/api/timetable', data=data, headers={'Content-Type':'application/json'})
try:
    r = urllib.request.urlopen(req, timeout=10)
    print('STATUS', r.status)
    print(r.read().decode())
except Exception as e:
    print('ERROR', type(e), e)
    try:
        print('BODY', e.read().decode())
    except Exception:
        pass
