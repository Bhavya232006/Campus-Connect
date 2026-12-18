import { Button } from "@/components/ui/button";
import { 
  GraduationCap, 
  BookOpen, 
  Settings, 
  Heart,
  ArrowRight,
  CheckCircle2
} from "lucide-react";
import { Link } from "react-router-dom";

const PortalsSection = () => {
  const portals = [
    {
      icon: GraduationCap,
      title: "Student Portal",
      description: "Access assignments, view grades, track attendance, and stay updated with campus announcements.",
      features: ["View Timetable", "Download Notes", "Check Results", "Submit Assignments"],
      gradient: "from-primary to-primary/70",
      delay: "0s",
    },
    {
      icon: BookOpen,
      title: "Teacher Portal",
      description: "Manage classes, upload materials, mark attendance, and communicate with students and parents.",
      features: ["Mark Attendance", "Upload Resources", "Grade Assignments", "Send Notifications"],
      gradient: "from-accent to-accent/70",
      delay: "0.1s",
    },
    {
      icon: Settings,
      title: "Admin Portal",
      description: "Complete control over campus operations, user management, and system configurations.",
      features: ["User Management", "Generate Reports", "System Settings", "Analytics Dashboard"],
      gradient: "from-warning to-warning/70",
      delay: "0.2s",
    },
    {
      icon: Heart,
      title: "Parent Portal",
      description: "Stay connected with your child's academic journey. Track progress and communicate with teachers.",
      features: ["View Attendance", "Track Performance", "Receive Updates", "Contact Teachers"],
      gradient: "from-success to-success/70",
      delay: "0.3s",
    },
  ];

  return (
    <section id="portals" className="py-24 bg-secondary/30 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />

      <div className="container mx-auto px-4 relative">
        {/* Section header */}
        <div className="max-w-2xl mx-auto text-center mb-16">
          <span className="inline-block px-4 py-1 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
            User Portals
          </span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            One Platform, Multiple Portals
          </h2>
          <p className="text-lg text-muted-foreground">
            Tailored experiences for every user. Each portal is designed with role-specific 
            features and intuitive navigation.
          </p>
        </div>

        {/* Portals grid */}
        <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {portals.map((portal) => (
            <div
              key={portal.title}
              className="group relative p-8 rounded-2xl bg-card border border-border hover:border-transparent hover:shadow-elevated transition-all duration-500 overflow-hidden"
              style={{ animationDelay: portal.delay }}
            >
              {/* Gradient overlay on hover */}
              <div className={`absolute inset-0 bg-gradient-to-br ${portal.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500`} />
              
              <div className="relative">
                {/* Icon */}
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${portal.gradient} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <portal.icon className="w-7 h-7 text-primary-foreground" />
                </div>

                {/* Content */}
                <h3 className="font-display text-2xl font-bold text-foreground mb-3">
                  {portal.title}
                </h3>
                <p className="text-muted-foreground mb-6">
                  {portal.description}
                </p>

                {/* Features list */}
                <ul className="space-y-2 mb-6">
                  {portal.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="w-4 h-4 text-success" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <Link to="/auth">
                  <Button variant="ghost" className="group/btn p-0 h-auto text-primary hover:text-primary/80">
                    Access Portal
                    <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PortalsSection;
