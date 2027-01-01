import glob, pathlib, zipfile
sets = {
    'train-kit': 'train-locomotive-b train-locomotive-c train-diesel-a train-carriage-lumber train-carriage-coal train-carriage-tank-large train-carriage-container-blue train-carriage-container-red train-locomotive-passenger-a train-electric-city-a train-electric-city-b train-electric-city-c train-carriage-box train-carriage-container-green train-carriage-dirt train-carriage-flatbed train-carriage-flatbed-wood train-carriage-tank train-carriage-wood train-diesel-b train-diesel-box-a train-diesel-box-b train-diesel-box-c train-diesel-c train-electric-bullet-a train-electric-bullet-b train-electric-bullet-c train-electric-double-a train-electric-double-b train-electric-double-c train-electric-square-a train-electric-square-b train-electric-square-c train-electric-subway-a train-electric-subway-b train-electric-subway-c train-locomotive-a train-locomotive-passenger-b train-tram-classic train-tram-modern train-tram-round',
    'suburban': 'building-type-a building-type-g building-type-k building-type-m building-type-o building-type-b building-type-r',
    'industrial': 'water-tower building-m building-i building-e shipping-container-a shipping-container-b',
    'car-kit': 'sedan suv truck taxi'
}
for kit, names in sets.items():
    with zipfile.ZipFile(glob.glob('kenney_objects/*'+kit+'*.zip')[0]) as archive:
        path = pathlib.Path('assets') / kit
        path.mkdir(exist_ok=True)
        for model in [name+'.glb' for name in names.split()] + ['Textures/colormap.png']:
            (path / pathlib.Path(model).name).write_bytes(archive.read('Models/GLB format/'+model))
        (path/'License.txt').write_bytes(archive.read('License.txt'))
